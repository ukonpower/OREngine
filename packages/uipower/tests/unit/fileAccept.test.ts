import { describe, expect, it } from 'vitest';

import { isDragAcceptable, isFileAccepted, isMimeTypeAcceptable, parseAccept } from '../../src/lib/fileAccept';

describe( 'parseAccept', () => {

	it( '拡張子と MIME 型に分け、空白を除いて小文字にそろえる', () => {

		expect( parseAccept( ' image/*, .PSD ,Application/JSON' ) ).toEqual( {
			extensions: [ '.psd' ],
			mimeTypes: [ 'image/*', 'application/json' ],
		} );

	} );

	it( '未指定・空文字・空の区切りは条件なしになる', () => {

		const empty = { extensions: [], mimeTypes: [] };

		expect( parseAccept( undefined ) ).toEqual( empty );
		expect( parseAccept( '' ) ).toEqual( empty );
		expect( parseAccept( ' , ,' ) ).toEqual( empty );

	} );

} );

describe( 'isFileAccepted', () => {

	it( 'accept が無ければ何でも受け付ける', () => {

		expect( isFileAccepted( 'notes.txt', 'text/plain', parseAccept( undefined ) ) ).toBe( true );

	} );

	it( '"image/*" は image/ で始まる型に当てはまる', () => {

		const rule = parseAccept( 'image/*' );

		expect( isFileAccepted( 'a.png', 'image/png', rule ) ).toBe( true );
		expect( isFileAccepted( 'a.txt', 'text/plain', rule ) ).toBe( false );

	} );

	it( 'MIME 型は完全に一致したときだけ当てはまり、大文字小文字は区別しない', () => {

		const rule = parseAccept( 'image/png' );

		expect( isFileAccepted( 'a.png', 'IMAGE/PNG', rule ) ).toBe( true );
		expect( isFileAccepted( 'a.jpg', 'image/jpeg', rule ) ).toBe( false );

	} );

	it( '拡張子は名前の末尾で判定し、大文字小文字は区別しない', () => {

		const rule = parseAccept( '.psd' );

		expect( isFileAccepted( 'Layer.PSD', '', rule ) ).toBe( true );
		expect( isFileAccepted( 'psd.txt', 'text/plain', rule ) ).toBe( false );

	} );

	it( 'MIME 型と拡張子のどちらかが当てはまれば受け付ける', () => {

		const rule = parseAccept( 'image/*,.psd' );

		expect( isFileAccepted( 'a.png', 'image/png', rule ) ).toBe( true );
		expect( isFileAccepted( 'a.psd', 'application/octet-stream', rule ) ).toBe( true );
		expect( isFileAccepted( 'a.txt', 'text/plain', rule ) ).toBe( false );

	} );

	it( '型が空のファイルは拡張子だけで判定する', () => {

		expect( isFileAccepted( 'a.png', '', parseAccept( 'image/*' ) ) ).toBe( false );
		expect( isFileAccepted( 'a.png', '', parseAccept( 'image/*,.png' ) ) ).toBe( true );

	} );

} );

describe( 'isMimeTypeAcceptable', () => {

	it( 'MIME 型の条件だけなら、当てはまらない型を受け付けない', () => {

		const rule = parseAccept( 'image/*' );

		expect( isMimeTypeAcceptable( 'image/png', rule ) ).toBe( true );
		expect( isMimeTypeAcceptable( 'text/plain', rule ) ).toBe( false );

	} );

	it( '型が空なら受け付ける側として扱う', () => {

		expect( isMimeTypeAcceptable( '', parseAccept( 'image/*' ) ) ).toBe( true );

	} );

	it( '拡張子の条件があるときは名前を見るまで分からないので受け付ける側として扱う', () => {

		expect( isMimeTypeAcceptable( 'text/plain', parseAccept( 'image/*,.psd' ) ) ).toBe( true );

	} );

} );

describe( 'isDragAcceptable', () => {

	const rule = parseAccept( 'image/*' );

	it( '1つでも受け付けうる型があれば受け付ける', () => {

		expect( isDragAcceptable( [ 'text/plain', 'image/png' ], rule ) ).toBe( true );

	} );

	it( 'すべて受け付けない型なら受け付けない', () => {

		expect( isDragAcceptable( [ 'text/plain', 'application/json' ], rule ) ).toBe( false );

	} );

	it( '型の一覧が空なら受け付ける側として扱う', () => {

		expect( isDragAcceptable( [], rule ) ).toBe( true );

	} );

} );
