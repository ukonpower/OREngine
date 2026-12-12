// orengine のコマンド一覧。help の表示・タイムアウト・書き込み系かどうか（中断されたときに撮り直してよいか）をここで決める

export type CommandSpec = {
	usage: string;
	description: string;
	timeoutMs: number;
	// 書き込み系。途中でタブがリロードされても撮り直さない（反映されたかが分からないので、確かめさせる）
	write?: boolean;
};

// 作品のリポジトリの雛形・tsconfig（init.ts / sync.ts）、プロジェクトの dev サーバー・ビルド（project.ts）と、要るツールのインストール（setup.ts）。dev サーバーへは繋がない
const PROJECT_COMMANDS: { usage: string; description: string }[] = [
	{ usage: 'init [<dir>]', description: '作品のリポジトリの雛形を作る（project/・package.json・tsconfig.json・.gitignore。既にあるファイルは上書きしない）。<dir> の省略時は実行した場所' },
	{ usage: 'sync [--project <dir>]', description: '.orengine/tsconfig.json（paths・コンパイラ設定・types）を、OREngine の置き場所に合わせて書き出す。npm install の後（prepare）と dev / build の起動時にも走る。--project の省略時は ./project' },
	{ usage: 'dev [--project <dir>]', description: 'エディタの dev サーバーを立てる。--project の省略時は ./project（orengine.json のあるディレクトリ）。シーンは ORENGINE_SCENE（省略時 main）、描画方式の上書きは ORENGINE_RENDERER' },
	{ usage: 'build [--project <dir>] [--editor]', description: 'player をビルドして自己解凍 HTML にパックする（<project>/dist/player/out.html）。--editor でエディタ込みの静的 HTML（サブパスへ置くときは BASE_PATH）。シーン・描画方式の指定は dev と同じ' },
	{ usage: 'setup', description: 'player ビルドの minify に要る shader_minifier（と mono）と、シーン CLI の headless に要る Playwright の Chromium を入れる（macOS / Linux）。入っているものは入れ直さない' },
];

// シーン CLI。dev サーバー経由でエディタのタブに実行させる
export const COMMANDS: { [ name: string ]: CommandSpec } = {
	status: { usage: 'status', description: '接続先の dev サーバー（立っている全部）・タブ・コードの版（code.upToDate）・シーン名・選択中のエンティティ・再生時刻（フレームと秒）・未保存の変更・本人が画面で変えた値の数（userChanges）', timeoutMs: 10000 },
	changes: { usage: 'changes [--keep]', description: 'シーン CLI が最後に書き込んでから、本人が画面で変えた値（エンティティ・コンポーネント・フィールド・前後の値）。見たら基準を今にする（--keep で残す）', timeoutMs: 10000 },
	tree: { usage: 'tree', description: '展開後の全エンティティ（ワールド座標・前方ベクトル・境界ボックス・コンポーネント）', timeoutMs: 10000 },
	get: { usage: 'get <entity> [<component>] [--field <path>] [--all]', description: '1エンティティのフィールドと全コンポーネントのフィールド値（<entity> は uuid かルートの名前から始まる名前パス）。<component> でそのコンポーネントだけ、--field でその値だけ。既定は hidden のフィールドと uuid を外す（--all で書式・選択肢・hidden・uuid も）', timeoutMs: 10000 },
	// 全コンポーネントを一度ずつ生成してフィールド定義を読むので他より長く待つ
	components: { usage: 'components [<Name>] [--all]', description: '登録済みコンポーネントの一覧とフィールド定義（default は既定値）。<Name> でそのコンポーネントだけ。hidden のフィールドは --all のときだけ', timeoutMs: 30000 },
	errors: { usage: 'errors', description: 'シェーダーエラー・GPU エラー・コンソールのエラー・解決できなかったコンポーネント・定義に無いフィールドの値（unknownFields）', timeoutMs: 5000 },
	'unknown-fields': { usage: 'unknown-fields', description: '開いているシーンにあるが、今のコンポーネントの定義に無いフィールドの値（消したフィールドの残り）。保存では消さずに書き戻している', timeoutMs: 10000 },
	'drop-unknown-fields': { usage: 'drop-unknown-fields', description: '開いているシーンの、定義に無いフィールドの値をすべて消して保存する（undo では戻らない。先に unknown-fields で中身を見る）', timeoutMs: 10000, write: true },
	// 書き込みは EditorAPI 経由でタブに反映し、応答の前にファイルへ保存する
	'add-entity': { usage: 'add-entity <parent> [--name <name>]', description: 'コンポーネントの無いエンティティを追加して uuid を返す（名前の省略時は Empty）', timeoutMs: 10000, write: true },
	'remove-entity': { usage: 'remove-entity <entity>', description: 'エンティティを子ごと削除する', timeoutMs: 10000, write: true },
	reparent: { usage: 'reparent <entity> <parent>', description: '親を付け替える（子ごと移す。ワールド座標は保ち、名前がぶつかれば Name.001 に採番する）。新しいパスを返す', timeoutMs: 10000, write: true },
	'add-component': { usage: 'add-component <entity> <Name>', description: 'コンポーネントを付ける（Name は components の name）', timeoutMs: 10000, write: true },
	'remove-component': { usage: 'remove-component <entity> <Name>', description: 'コンポーネントを外す（Name は登録名か uuid）', timeoutMs: 10000, write: true },
	set: { usage: 'set <entity> [<component>] <path> <value>', description: 'フィールドを書き換える。値はフィールドの型で解釈する（数値 / 1,2,3 / true|false / 文字列 / 選択肢）', timeoutMs: 10000, write: true },
	undo: { usage: 'undo', description: '直前の操作を取り消す（GUI の操作と履歴を共有）', timeoutMs: 5000, write: true },
	redo: { usage: 'redo', description: '取り消した操作をやり直す', timeoutMs: 5000, write: true },
	settings: { usage: 'settings [renderer|scene|editor] [--field <path>] [--all]', description: 'エンティティ以外の設定（renderer はシーンの renderer、scene はシーンの timeline/* と resolution/*（どちらも開いているシーンのファイル）、editor は editor.local.json）の書き換えられる path と現在値。--field でその値だけ、--all で書式・選択肢も', timeoutMs: 10000 },
	'set-setting': { usage: 'set-setting <renderer|scene|editor> <path> <value>', description: '設定を書き換える（undo が効く）。値の解釈は set と同じ', timeoutMs: 10000, write: true },
	// キーフレーム。<path> は set と同じフィールドの path で、数値配列の要素1つは <path>/<番号>（position/1 = y）。時刻は秒
	curves: { usage: 'curves', description: 'カーブの一覧（ID・名前・キー数・使用数・使っているエンティティとフィールド）', timeoutMs: 10000 },
	'curve-get': { usage: 'curve-get <curveId>', description: 'カーブの中身を JSON（{ name?, keys: [ { time, value, interpolation, handleType, left, right } ] }。時刻・ハンドルの x は秒）で返す', timeoutMs: 10000 },
	'curve-set': { usage: 'curve-set <curveId> <json>', description: 'カーブの中身を curve-get と同じ形の JSON で差し替える（ハンドルは種類に従って置き直す。自動系の種類は left / right を省略できる。keys を空にするとリンクも外れる）', timeoutMs: 10000, write: true },
	'key-insert': { usage: 'key-insert <entity> [<component>] <path> --time <秒> [--value <値>]', description: 'キーを打つ（I と同じ。数値配列は要素を指定しなければ全要素）。--value が無ければフィールドの今の値。時刻は timeline/fps のコマに揃える', timeoutMs: 10000, write: true },
	'key-delete': { usage: 'key-delete <entity> [<component>] <path> --time <秒>', description: 'キーを消す（Alt+I と同じ。最後のキーを消すとリンクも外れる）', timeoutMs: 10000, write: true },
	'curve-paste': { usage: 'curve-paste <entity> [<component>] <path> <curveId> --link | --copy', description: 'カーブを要素1つに貼り付ける（--link は共有、--copy は複製）', timeoutMs: 10000, write: true },
	'curve-unlink': { usage: 'curve-unlink <entity> [<component>] <path>', description: '要素1つが共有しているカーブを複製して指し直す', timeoutMs: 10000, write: true },
	'curve-link-settings': { usage: 'curve-link-settings <entity> [<component>] <path> [--scale <倍率>] [--offset <足し算>] [--name <カーブ名>]', description: '要素1つのリンクの倍率・足し算と、リンク先のカーブの名前を変える（--name "" で名前を外す）', timeoutMs: 10000, write: true },
	// 一覧・中身はファイルを読むだけなので、タブを通さず dev サーバーの REST から読む（headless も起動しない）
	scenes: { usage: 'scenes', description: 'シーン名の一覧・タブが開いているシーン・editor.local.json に残っている最後に開いたシーン', timeoutMs: 5000 },
	'scene-get': { usage: 'scene-get <name>', description: 'シーンファイルの中身（renderer / resolution / timeline 込み）', timeoutMs: 5000 },
	// 作成・削除はその場でファイルに反映される。scene-open はタブのシーンを差し替える（未保存の変更があればエラー）
	'scene-create': { usage: 'scene-create <name> [--from <scene>] [--open]', description: '空のシーンを作る（--from でそのシーンを複製、--open で作ったシーンを開く）', timeoutMs: 15000, write: true },
	'scene-delete': { usage: 'scene-delete <name>', description: 'シーンを削除する（開いているシーンは不可）', timeoutMs: 10000, write: true },
	'scene-open': { usage: 'scene-open <name>', description: 'タブが開くシーンを切り替える（未保存の変更があるときはエラー）', timeoutMs: 15000, write: true },
	// 描画・GPU からの読み戻し・PNG エンコードを待つ（webgpu の初回はパイプライン生成も入る）
	shot: { usage: 'shot <out.png> [--camera <entity> | --from x,y,z --to x,y,z] [--time <秒> | --frame <フレーム>] [--frames <コマ数>] [--size <幅>x<高さ>] [--view <final|パス名>]', description: '指定したカメラ・時刻の描画を PNG に書き出す（--frame はフレーム番号で、fps によらず 秒 × 60。--frames は時刻の何コマ前から 1/60 秒ずつ進めて撮るか、--size は出力の大きさで省略時はシーンの resolution/*、--view はパスのラベルで省略時は final。一覧は views）', timeoutMs: 60000 },
	profile: { usage: 'profile [--time <秒> | --frame <フレーム>] [--frames <コマ数>]', description: 'フレームの CPU の時間（工程ごと）とパスごとの GPU の時間を、--frames フレーム（既定 60）の平均・最大（ms）で返す。測るのはシーンカメラで見ているビューポート（無ければ先頭）で、ほかのビューは otherViews にまとめる。--time / --frame を渡すと再生を止めてその時刻で測り、終わったら戻す。GPU の時間を測れないバックエンドでは gpu が null', timeoutMs: 60000 },
	frames: { usage: 'frames <dir> --start <フレーム> --end <フレーム> [--step <コマ>] [--camera <entity> | --from x,y,z --to x,y,z] [--size <幅>x<高さ>] [--view <final|パス名>] [--cols <列>]', description: '連続したコマを撮る。start から end まで 1/60 秒ずつ進めて描き、step コマおきに <dir>/frame-<番号>.png と番号入りで並べた sheet.png を書く（--size の省略時はシーンの resolution/* の比率のまま幅 480）。隣り合うコマの差（typicalDiff・largest）と、急に変わった箇所（jumps。ちらつき・ループの継ぎ目）、一色のコマ（flat）を返す', timeoutMs: 300000 },
	views: { usage: 'views', description: 'shot の --view に渡せるパスのラベルの一覧（今の時刻でシーンカメラのビューを1回描いて集める）', timeoutMs: 30000 },
	// 書き込みを含むかは中身で決まる（index.ts）
	batch: { usage: 'batch [<file>]', description: '1行1コマンド（先頭の orengine は省く。# で始まる行と空行は飛ばす）をまとめて実行する。ファイルを省くと標準入力から読む。途中で失敗したらそれまでの書き込みをすべて取り消し、成功したら undo 1回ぶんにまとめて保存は1回', timeoutMs: 120000 },
	img: { usage: 'img diff|crop|pixel|stats|sheet …', description: '手元の PNG を扱う（dev サーバーを使わない）。diff <a> <b> [--out 差の画像] / crop <in> <x> <y> <幅> <高さ> <out> / pixel <in> <x> <y> / stats <in>...（一色か）/ sheet <out> <in>... [--cols]', timeoutMs: 0 },
	server: { usage: 'server [list | start | stop]', description: '立っている dev サーバーの一覧（list・省略時）／自分用の dev サーバーを立てる（start）／自分用の dev サーバーを閉じる（stop。本人の dev サーバーは止めない）', timeoutMs: 120000 },
};

export const usageText = () => {

	const lines = [
		'Usage: npx orengine <command> [args...]',
		'',
		'Project commands:',
	];

	for ( const spec of PROJECT_COMMANDS ) {

		lines.push( `  ${spec.usage}`, `      ${spec.description}` );

	}

	lines.push(
		'',
		'Scene commands: npx orengine <command> [args...] [--project <dir>] [--renderer <webgl|webgpu>] [--url <devServerUrl>] [--timeout <ms>]',
		'',
		'  接続先は立っている dev サーバーから選ぶ（本人のタブが最後にフォーカスされたもの）。--project でプロジェクトを絞れる。',
		'  1台も無ければ、本人のものとぶつからないポート（3400〜）で自分用の dev サーバーを立てる（10 分使わなければ閉じる）。',
		'',
	);

	for ( const spec of Object.values( COMMANDS ) ) {

		// 書き込み系は usage が長く桁が揃わないので、説明は次の行に下げる
		lines.push( `  ${spec.usage}`, `      ${spec.description}` );

	}

	return lines.join( '\n' );

};
