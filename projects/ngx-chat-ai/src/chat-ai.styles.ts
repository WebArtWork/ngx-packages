/**
 * Shared styles of the package components. They read the app's theme variables (`--c-*`, `--radius-*`,
 * as set by @wawjs/ngx-ui themes) with fallbacks, so the pages fit the app without its Tailwind setup.
 * Every class starts with `nca-`; override them or the `--nca-*` variables to restyle.
 */
export const NGX_CHAT_AI_BASE_STYLES = `
.nca {
	--nca-text-strong: var(--c-text-strong, var(--c-text-primary, #0f172a));
	--nca-text: var(--c-text, var(--nca-text-strong));
	--nca-muted: var(--c-text-muted, #64748b);
	--nca-bg: var(--c-bg-primary, #f8fafc);
	--nca-surface: var(--c-bg-secondary, #ffffff);
	--nca-hover: var(--c-bg-tertiary, #f1f5f9);
	--nca-border: var(--c-border, #e2e8f0);
	--nca-primary: var(--c-primary, #2563eb);
	--nca-primary-hover: var(--c-primary-hover, var(--nca-primary));
	--nca-on-primary: var(--c-on-primary, #ffffff);
	--nca-danger: var(--c-secondary, var(--c-danger, #dc2626));
	--nca-accent: var(--c-accent, var(--nca-primary));
	--nca-accent-soft: var(--c-accent-soft, var(--nca-hover));
	--nca-radius: var(--radius-card, 12px);
	--nca-radius-btn: var(--radius-btn, 8px);
	--nca-focus: var(--focus-ring, 0 0 0 3px rgb(37 99 235 / 0.3));
	color: var(--nca-text);
	font-size: 0.875rem;
	line-height: 1.5;
}
.nca *, .nca *::before, .nca *::after { box-sizing: border-box; }
.nca :is(h1, h2, h3, p, ul, ol, fieldset, legend, pre) { margin: 0; padding: 0; }
.nca :is(ul, ol) { list-style: none; }
.nca fieldset { border: 0; min-width: 0; }
.nca-sr-only {
	position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
	overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}
.nca-card {
	min-width: 0;
	border: 1px solid var(--nca-border);
	border-radius: calc(var(--nca-radius) * 2);
	background: var(--nca-surface);
	padding: 1rem;
}
.nca-heading + .nca-muted, .nca-title + p { margin-top: 0.25rem; }
.nca-title { font-size: 1.5rem; font-weight: 600; line-height: 1.25; color: var(--nca-text-strong); }
.nca-heading { font-size: 1rem; font-weight: 600; color: var(--nca-text-strong); }
.nca-strong { font-weight: 600; color: var(--nca-text-strong); }
.nca-muted { color: var(--nca-muted); }
.nca-small { font-size: 0.75rem; line-height: 1.25rem; }
.nca-alert { color: var(--nca-danger); }
.nca-badge {
	display: inline-flex; align-items: center; border-radius: 9999px; padding: 0.125rem 0.5rem;
	font-size: 0.75rem; font-weight: 500; background: var(--nca-hover); color: var(--nca-muted);
}
.nca-badge--accent { background: var(--nca-accent-soft); color: var(--nca-text-strong); }
.nca-btn {
	display: inline-flex; align-items: center; justify-content: center; gap: 0.25rem;
	min-height: 2.5rem; padding: 0 1rem; border-radius: 9999px; cursor: pointer;
	border: 1px solid var(--nca-border); background: transparent; color: var(--nca-text-strong);
	font: inherit; font-weight: 600; transition: background-color 0.15s, opacity 0.15s;
}
.nca-btn:hover:not(:disabled) { background: var(--nca-hover); }
.nca-btn--primary { border-color: transparent; background: var(--nca-primary); color: var(--nca-on-primary); }
.nca-btn--primary:hover:not(:disabled) { background: var(--nca-primary-hover); }
.nca-btn--ghost { border-color: transparent; }
.nca-btn--danger { border-color: transparent; color: var(--nca-danger); }
.nca-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.nca-icon-btn {
	display: inline-grid; place-items: center; flex-shrink: 0; width: 2.25rem; height: 2.25rem;
	border: 0; border-radius: 9999px; background: transparent; color: var(--nca-text); cursor: pointer;
}
.nca-icon-btn:hover { background: var(--nca-bg); }
.nca-icon { width: 1.1rem; height: 1.1rem; flex-shrink: 0; }
.nca :is(button, a, input, select, textarea, [tabindex]):focus-visible { outline: none; box-shadow: var(--nca-focus); }
.nca-field { display: grid; gap: 0.25rem; min-width: 0; }
.nca-input {
	width: 100%; min-height: 2.75rem; padding: 0 0.75rem; font: inherit; color: var(--nca-text-strong);
	border: 1px solid var(--nca-border); border-radius: var(--nca-radius-btn); background: var(--nca-surface);
}
textarea.nca-input { min-height: 7rem; padding: 0.5rem 0.75rem; resize: vertical; }
.nca-check { width: 1rem; height: 1rem; margin: 0.15rem 0 0; flex-shrink: 0; accent-color: var(--nca-primary); }
@keyframes nca-pulse { 50% { opacity: 0.35; } }
@media (prefers-reduced-motion: reduce) { .nca * { animation: none !important; } }
`;
