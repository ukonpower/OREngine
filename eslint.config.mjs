import path from "node:path";
import { fileURLToPath } from "node:url";

import { fixupConfigRules, fixupPluginRules } from "@eslint/compat";
import { FlatCompat } from "@eslint/eslintrc";
import js from "@eslint/js";
import tsParser from "@typescript-eslint/parser";
import boundaries from "eslint-plugin-boundaries";
import _import from "eslint-plugin-import";
import globals from "globals";

const __filename = fileURLToPath( import.meta.url );
const __dirname = path.dirname( __filename );
const compat = new FlatCompat( {
	baseDirectory: __dirname,
	recommendedConfig: js.configs.recommended,
	allConfig: js.configs.all
} );

// feature の公開 API（feature 外から import してよいファイル）。contexts/・lib/ は内部実装
const FEATURE_PUBLIC_API = {
	type: "feature",
	fileInternalPath: [ "index.tsx", "components/**", "hooks/**", "providers/**" ],
};

const SHARED = [ "ui", "shared-hooks", "shared-lib" ];

export default [ {
	ignores: [ "**/dist", "storybook-static/", "site/", "tmp/" ],
}, ...fixupConfigRules( compat.extends(
	"mdcs",
	"eslint:recommended",
	"plugin:@typescript-eslint/recommended",
	"plugin:react-hooks/recommended",
) ), {
	files: [ "**/*.{ts,tsx}" ],

	plugins: {
		import: fixupPluginRules( _import ),
	},

	languageOptions: {
		globals: {
			...globals.browser,
		},

		parser: tsParser,
	},

}, {
	// 本体は react / react-dom だけに依存する（利用側に余計な依存を持ち込まないため）。
	// devDependencies は node_modules にあるので tsc では止まらず、ここで止める
	files: [ "src/**/*.{ts,tsx}" ],
	ignores: [ "src/**/*.stories.tsx" ],

	rules: {
		"no-restricted-imports": [ "error", {
			patterns: [ {
				regex: "^(?!(react|react-dom)(/|$)|\\.)",
				message: "uipower の本体は react / react-dom と相対パス以外を import できません",
			} ],
		} ],
	},
}, {
	// レイヤー依存ルール（CLAUDE.md「レイヤー依存ルール」を機械的に守る）
	//   index.ts → features → components/ui
	// - 兄弟 feature 間の import は禁止（feature は自分自身のみ参照可）
	// - feature の contexts/・lib/ は feature 外から import 不可
	files: [ "src/**/*.{ts,tsx}", ".storybook/**/*.{ts,tsx}" ],

	plugins: {
		boundaries,
	},

	settings: {
		"import/resolver": {
			typescript: {
				project: "./tsconfig.json",
			},
		},

		"boundaries/elements": [
			{ type: "ui", pattern: "src/components/ui/*", capture: [ "componentName" ] },
			{ type: "feature", pattern: "src/features/*", capture: [ "featureName" ] },
			{ type: "shared-hooks", pattern: "src/hooks" },
			{ type: "shared-lib", pattern: "src/lib" },
			{ type: "storybook-support", pattern: ".storybook/*" },
		],

		// 単一ファイルは element でなく file category で分類する（v7 の boundaries/files 形式）
		"boundaries/files": [
			{ category: "entry", pattern: [ "src/index.ts" ] },
			{ category: "story", pattern: [ "src/**/*.stories.tsx" ] },
		],
	},

	rules: {
		"boundaries/dependencies": [ "error", {
			default: "disallow",
			message: "レイヤー依存ルール違反です（{{from.type}} から {{to.type}} は import できません）。CLAUDE.md の「レイヤー依存ルール」を参照してください。",
			policies: [
				{
					from: { file: { categories: "entry" } },
					allow: { to: { element: [ FEATURE_PUBLIC_API, { type: SHARED } ] } },
				},
				{
					// ストーリーは feature を単体で立てるためのものなので、足場（decorators）も許す
					from: { file: { categories: "story" } },
					allow: { to: { element: [ FEATURE_PUBLIC_API, { type: [ ...SHARED, "storybook-support" ] } ] } },
				},
				{
					from: { element: { type: "storybook-support" } },
					allow: { to: { element: [ FEATURE_PUBLIC_API, { type: [ ...SHARED, "storybook-support" ] } ] } },
				},
				{
					from: { element: { type: "feature" } },
					allow: { to: { element: [
						{ type: "feature", captured: { featureName: "{{from.featureName}}" } },
						{ type: SHARED },
					] } },
				},
				{
					from: { element: { type: "ui" } },
					allow: { to: { element: { type: SHARED } } },
				},
				{
					from: { element: { type: "shared-hooks" } },
					allow: { to: { element: { type: [ "shared-hooks", "shared-lib" ] } } },
				},
				{
					from: { element: { type: "shared-lib" } },
					allow: { to: { element: { type: "shared-lib" } } },
				},
			],
		} ],
	},
}, {
	files: [ "**/*.{ts,tsx}" ],

	rules: {
		indent: [ "error", "tab" ],
		"no-multiple-empty-lines": "error",
		"@typescript-eslint/no-unused-vars": "off",
		"@typescript-eslint/no-explicit-any": "off",

		// React Compiler 由来の新ルール（react-hooks v7）。OREngine から持ってきた既存の
		// latest-ref パターンと effect 内 setState の書き換えは別途リファクタリングで対応するまで無効化する
		"react-hooks/refs": "off",
		"react-hooks/set-state-in-effect": "off",

		"import/order": [ "error", {
			groups: [
				"builtin",
				"external",
				"internal",
				"parent",
				"sibling",
				"index",
				"object",
				"type",
			],

			"newlines-between": "always",
			pathGroupsExcludedImportTypes: [ "builtin" ],

			alphabetize: {
				order: "asc",
				caseInsensitive: true,
			},
		} ],
	},
} ];
