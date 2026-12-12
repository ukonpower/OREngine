// <input type="file"> の accept と同じ書き方（例: "image/*,.psd"）でファイルを受け付けるかを判定する。
// File ではなく名前と MIME 型の文字列を受け、DOM の無い単体テストで確かめられるようにする

/*-------------------------------
	accept の解釈
-------------------------------*/

export type AcceptRule = {
	// 拡張子（".psd"）。先頭のドットを含み、小文字にそろえる
	extensions: string[];
	// MIME 型（"image/png"）と、その大分類のワイルドカード（"image/*"）。小文字にそろえる
	mimeTypes: string[];
};

// accept の文字列を拡張子と MIME 型に分ける。空のときはどちらも空になり、何でも受け付ける
export const parseAccept = ( accept: string | undefined ): AcceptRule => {

	const rule: AcceptRule = { extensions: [], mimeTypes: [] };

	if ( accept === undefined ) {

		return rule;

	}

	const parts = accept.split( ',' );

	for ( const part of parts ) {

		const trimmed = part.trim();
		const token = trimmed.toLowerCase();

		if ( token === '' ) {

			continue;

		}

		if ( token.startsWith( '.' ) ) {

			rule.extensions.push( token );

		} else {

			rule.mimeTypes.push( token );

		}

	}

	return rule;

};

// 条件が1つも無い（accept を指定していない）か
const acceptsAnything = ( rule: AcceptRule ): boolean => {

	return rule.extensions.length === 0 && rule.mimeTypes.length === 0;

};

// MIME 型が rule の MIME 型のどれかに当てはまるか。"image/*" は "image/" で始まる型すべてに当てはまる
const matchesMimeType = ( mimeType: string, rule: AcceptRule ): boolean => {

	const type = mimeType.toLowerCase();

	if ( type === '' ) {

		return false;

	}

	for ( const accepted of rule.mimeTypes ) {

		if ( accepted.endsWith( '/*' ) ) {

			const prefix = accepted.slice( 0, accepted.length - 1 );

			if ( type.startsWith( prefix ) ) {

				return true;

			}

			continue;

		}

		if ( type === accepted ) {

			return true;

		}

	}

	return false;

};

// ファイル名が rule の拡張子のどれかで終わるか
const matchesExtension = ( fileName: string, rule: AcceptRule ): boolean => {

	const name = fileName.toLowerCase();

	for ( const extension of rule.extensions ) {

		if ( name.endsWith( extension ) ) {

			return true;

		}

	}

	return false;

};

/*-------------------------------
	判定
-------------------------------*/

// 重ねている間の判定。ドラッグ中は名前が読めないので、型が空のときと拡張子の条件があるときは受け付ける側に倒す
export const isMimeTypeAcceptable = ( mimeType: string, rule: AcceptRule ): boolean => {

	if ( acceptsAnything( rule ) ) {

		return true;

	}

	if ( mimeType === '' ) {

		return true;

	}

	if ( rule.extensions.length > 0 ) {

		return true;

	}

	return matchesMimeType( mimeType, rule );

};

// 重ねている間、ドラッグ中のファイルの MIME 型のうち1つでも受け付けうるものがあるか。型の一覧が空のときも受け付ける側に倒す
export const isDragAcceptable = ( mimeTypes: string[], rule: AcceptRule ): boolean => {

	if ( mimeTypes.length === 0 ) {

		return true;

	}

	for ( const mimeType of mimeTypes ) {

		if ( isMimeTypeAcceptable( mimeType, rule ) ) {

			return true;

		}

	}

	return false;

};

// 落とした後の判定。MIME 型と拡張子のどちらかが当てはまれば受け付ける
export const isFileAccepted = ( fileName: string, mimeType: string, rule: AcceptRule ): boolean => {

	if ( acceptsAnything( rule ) ) {

		return true;

	}

	if ( matchesMimeType( mimeType, rule ) ) {

		return true;

	}

	return matchesExtension( fileName, rule );

};
