/** An image to edit: a URL (also a data URL) or a file. */
export type FabricImageEditorInput = string | Blob;

export type FabricImageEditorFormat = 'png' | 'jpeg' | 'webp';

/** The tools of the toolbar, in this order. */
export type FabricImageEditorTool =
	'select' | 'pen' | 'highlighter' | 'arrow' | 'rect' | 'ellipse' | 'text' | 'blur' | 'crop';

export const FABRIC_IMAGE_EDITOR_TOOLS: FabricImageEditorTool[] = [
	'select',
	'pen',
	'highlighter',
	'arrow',
	'rect',
	'ellipse',
	'text',
	'blur',
	'crop',
];

/** Which tools to show. Every tool is shown unless it is set to `false`. */
export type FabricImageEditorTools = Partial<Record<FabricImageEditorTool, boolean>>;

export interface FabricImageEditorColor {
	name: string;
	value: string;
}

export const DEFAULT_FABRIC_IMAGE_EDITOR_COLORS: FabricImageEditorColor[] = [
	{ name: 'Red', value: '#ef4444' },
	{ name: 'Orange', value: '#f97316' },
	{ name: 'Yellow', value: '#facc15' },
	{ name: 'Green', value: '#22c55e' },
	{ name: 'Blue', value: '#3b82f6' },
	{ name: 'Purple', value: '#a855f7' },
	{ name: 'Black', value: '#111827' },
	{ name: 'White', value: '#ffffff' },
];

/** Stroke widths in screen pixels, whatever the size of the image. */
export const DEFAULT_FABRIC_IMAGE_EDITOR_WIDTHS = [2, 4, 8];

/** Every visible text, so the editor can be translated. */
export interface FabricImageEditorLabels {
	toolbar: string;
	select: string;
	pen: string;
	highlighter: string;
	arrow: string;
	rect: string;
	ellipse: string;
	text: string;
	blur: string;
	crop: string;
	color: string;
	width: string;
	undo: string;
	redo: string;
	delete: string;
	cancel: string;
	save: string;
	loading: string;
	loadError: string;
	newText: string;
}

export const DEFAULT_FABRIC_IMAGE_EDITOR_LABELS: FabricImageEditorLabels = {
	toolbar: 'Image tools',
	select: 'Select and move',
	pen: 'Pen',
	highlighter: 'Highlighter',
	arrow: 'Arrow',
	rect: 'Rectangle',
	ellipse: 'Ellipse',
	text: 'Text',
	blur: 'Blur an area',
	crop: 'Crop',
	color: 'Color',
	width: 'Line width',
	undo: 'Undo',
	redo: 'Redo',
	delete: 'Delete the selected object',
	cancel: 'Cancel',
	save: 'Save',
	loading: 'Loading image',
	loadError: 'The image could not be loaded',
	newText: 'Text',
};

/** The edited image. */
export interface FabricImageEditorResult {
	blob: Blob;
	format: FabricImageEditorFormat;
	width: number;
	height: number;
}
