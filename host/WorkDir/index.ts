import path from 'node:path';

// 作品のリポジトリのルートと、dev・CLI が書く作業ファイルの置き場（.orengine/。gitignore）。
// OREngine の置き場所（node_modules の中か submodule か）ではなく、orengine を実行した場所（cwd）で決める。
// OREngine の中に書くと、npm 版では入れ直しで消え、同じ OREngine を使う別の作品とも混ざるため。OREngine を直接開いているときは OREngine のルートになる
export const WORK_ROOT = process.cwd();

// 作業ファイルの置き場のディレクトリ名。orengine init が作品のリポジトリの .gitignore と tsconfig.json の extends に書く
export const WORK_DIR_NAME = '.orengine';

// orengine sync（.orengine/tsconfig.json）も書くので、ほかの書き手はサブディレクトリに分ける
export const WORK_DIR = path.join( WORK_ROOT, WORK_DIR_NAME );
