// Publishes every package whose version is not on npm yet. Run by .github/workflows/release.yml when the
// Changesets release pull request is merged; never by hand.
//
// Angular libraries are published from dist/<package> (ng-packagr writes the publishable package.json
// there), so `changeset publish`, which publishes the workspace folder, cannot be used. This script:
// 1. builds every library in dependency order (scripts/build-libs.mjs);
// 2. runs `npm publish ./dist/<package> --provenance --access public` for each unpublished version
//    (trusted publishing: npm takes the identity from the workflow's OIDC token);
// 3. creates the git tag `<name>@<version>` and appends a `git-tag` event to the file in
//    CHANGESETS_OUTPUT, which changesets/action reads to push the tags and create GitHub releases.
//
// `--dry-run` checks what would be published without publishing or tagging; `--skip-build` uses the
// dist folders of an earlier build (CI builds first).
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const _rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const _dryRun = process.argv.includes('--dry-run');
const _skipBuild = process.argv.includes('--skip-build');
const _isWindows = process.platform === 'win32';

const _run = (command, args, options = {}) => {
	const result = spawnSync(
		_isWindows ? 'cmd.exe' : command,
		_isWindows ? ['/d', '/s', '/c', command, ...args] : args,
		{
			cwd: _rootDir,
			encoding: 'utf8',
			...options,
		},
	);

	if (result.error) throw result.error;

	return result;
};

const _readJson = file =>
	JSON.parse(readFileSync(path.join(_rootDir, file), 'utf8').replace(/^﻿/, ''));

// Same order as scripts/build-libs.mjs, so a package is published after the packages it peers on.
const _buildOrder = readFileSync(path.join(_rootDir, 'scripts', 'build-libs.mjs'), 'utf8')
	.match(/const _libs = \[([\s\S]*?)\]/)[1]
	.match(/'([^']+)'/g)
	.map(name => name.slice(1, -1));

const _isPublished = (name, version) => {
	const result = _run(_isWindows ? 'npm.cmd' : 'npm', ['view', `${name}@${version}`, 'version']);

	return result.status === 0 && result.stdout.trim() === version;
};

const _tagExists = tag => _run('git', ['tag', '--list', tag]).stdout.trim() === tag;

if (!_skipBuild) {
	const build = _run('node', ['scripts/build-libs.mjs'], { stdio: 'inherit' });
	if (build.status !== 0) process.exit(build.status ?? 1);
}

const _published = [];

for (const folder of _buildOrder) {
	const { name, version } = _readJson(`projects/${folder}/package.json`);
	const dist = `dist/${folder}`;

	if (_isPublished(name, version)) {
		console.log(`${name}@${version} is already on npm.`);
		continue;
	}

	if (!existsSync(path.join(_rootDir, dist, 'package.json'))) {
		console.error(`${dist}/package.json is missing; the build did not produce ${name}.`);
		process.exit(1);
	}

	const built = _readJson(`${dist}/package.json`);
	if (built.name !== name || built.version !== version) {
		console.error(
			`${dist}/package.json is ${built.name}@${built.version}, expected ${name}@${version}.`,
		);
		process.exit(1);
	}

	if (_dryRun) {
		console.log(`Would publish ${name}@${version} from ${dist}.`);
		continue;
	}

	console.log(`\n=== Publishing ${name}@${version} ===`);
	const publish = _run(
		_isWindows ? 'npm.cmd' : 'npm',
		['publish', `./${dist}`, '--provenance', '--access', 'public'],
		{
			stdio: 'inherit',
		},
	);

	if (publish.status !== 0) {
		console.error(
			`Publishing ${name}@${version} failed. Packages published before it stay published.`,
		);
		process.exit(publish.status ?? 1);
	}

	const tag = `${name}@${version}`;
	if (!_tagExists(tag)) _run('git', ['tag', tag]);

	if (process.env.CHANGESETS_OUTPUT) {
		appendFileSync(
			process.env.CHANGESETS_OUTPUT,
			JSON.stringify({ type: 'git-tag', tag, packageName: name }) + '\n',
		);
	}

	console.log(`New tag: ${tag}`);
	_published.push(tag);
}

console.log(_published.length ? `\nPublished: ${_published.join(', ')}` : '\nNothing to publish.');
