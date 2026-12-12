import { FolderIcon } from '../FolderIcon';

import { Thumbnail } from '.';

import type { Meta, StoryObj } from '@storybook/react-vite';

// 外部の画像に頼らず、その場で作る見本の画像（縦横比を変えて object-fit: contain の収まり方を見せる）
const sampleImage = ( width: number, height: number, hue: number ) => {

	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
		+ `<rect width="${width}" height="${height}" fill="hsl(${hue} 45% 40%)"/>`
		+ `<circle cx="${width / 2}" cy="${height / 2}" r="${Math.min( width, height ) / 3}" fill="hsl(${hue} 60% 70%)"/>`
		+ '</svg>';

	return `data:image/svg+xml,${encodeURIComponent( svg )}`;

};

// 札は Badge の代わりに文字で置く
const badge = <span style={{ color: 'var(--or-status-new)', fontSize: 'var(--or-font-xs)' }}>NEW</span>;

const meta = {
	title: 'ui/Thumbnail',
	component: Thumbnail,
	// 枚は親の幅いっぱいに広がるので、グリッドの1枚分の幅を与える
	decorators: [ ( Story ) => <div style={{ width: '120px', padding: '10px' }}><Story /></div> ],
} satisfies Meta<typeof Thumbnail>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
	args: { src: sampleImage( 64, 64, 200 ), caption: 'noise.png' },
};

// 横長・縦長の画像も見本の枠に全体を収める
export const Wide: Story = {
	args: { src: sampleImage( 128, 48, 30 ), caption: 'gradient_ramp_long_name.png' },
};

export const WithBadge: Story = {
	args: { src: sampleImage( 48, 96, 120 ), caption: 'albedo.png', badge },
};

export const Selected: Story = {
	args: { src: sampleImage( 64, 64, 200 ), caption: 'noise.png', selected: true },
};

export const Active: Story = {
	args: { src: sampleImage( 64, 64, 200 ), caption: 'noise.png', selected: true, active: true },
};

// src を省くと、絵が無いことを示す市松模様になる
export const Blank: Story = {
	args: { caption: 'untitled.png' },
};

// 画像の代わりに、アイコンなどの中身を置く
export const CustomPreview: Story = {
	args: { caption: 'textures', children: <FolderIcon /> },
};

// キャプションの下に2行目を置く
export const WithDetail: Story = {
	args: { src: sampleImage( 64, 64, 200 ), caption: 'noise.png', detail: <span>512 × 512 · 84 KB</span> },
};
