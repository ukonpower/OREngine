import os from 'node:os';
import path from 'node:path';

// shader_minifier の版と置き場。orengine setup が入れ、ShaderBuilder が既定でここを実行する

// 版を固定して、CI とローカルの packed サイズの計測条件をそろえる
export const SHADER_MINIFIER_VERSION = '1.6.0';

export const SHADER_MINIFIER_URL = `https://github.com/laurentlb/shader-minifier/releases/download/${SHADER_MINIFIER_VERSION}/shader_minifier.exe`;

// OREngine が入れるツールの置き場。消しても orengine setup で入れ直せるのでキャッシュの場所に置く。
// OS ごとの分け方は Playwright のブラウザ（ms-playwright）と同じ
export const toolCacheDir = () => {

	const home = os.homedir();

	if ( process.platform === 'darwin' ) {

		return path.join( home, 'Library', 'Caches', 'orengine' );

	}

	if ( process.platform === 'win32' ) {

		return path.join( process.env.LOCALAPPDATA || path.join( home, 'AppData', 'Local' ), 'orengine' );

	}

	return path.join( process.env.XDG_CACHE_HOME || path.join( home, '.cache' ), 'orengine' );

};

// 版ごとに分けて置く。版を上げたら orengine setup が新しい版を隣に入れ、古い版を消さなくても済む
export const shaderMinifierPath = () => path.join( toolCacheDir(), 'shader_minifier', SHADER_MINIFIER_VERSION, 'shader_minifier.exe' );

// ShaderBuilder が実行するコマンド。ORENGINE_SHADER_MINIFIER で丸ごと上書きできる（例: "mono /path/to/shader_minifier.exe"）。
// Windows は .NET でそのまま動くので PATH の shader_minifier.exe を使う（orengine setup は macOS / Linux だけ）
export const shaderMinifierCommand = () => {

	const override = process.env.ORENGINE_SHADER_MINIFIER;

	if ( override ) return override;

	if ( process.platform === 'win32' ) return 'shader_minifier.exe';

	return `mono "${shaderMinifierPath()}"`;

};
