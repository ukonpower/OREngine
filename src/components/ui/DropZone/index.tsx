import { useRef, useState } from 'react';

import { isDragAcceptable, isFileAccepted, parseAccept } from '../../../lib/fileAccept';

import style from './index.module.scss';

export type DropZoneProps = {
	label: string;
	hint?: string;
	// <input type="file"> の accept と同じ書き方（例: "image/*,.psd"）
	accept?: string;
	multiple?: boolean;
	// 受け付けないものを重ねている間に label の代わりに出す文字
	rejectLabel?: string;
	onDrop: ( files: File[] ) => void;
	onReject?: ( files: File[] ) => void;
	// 渡すと children 全体で受け、重ねている間だけ上に label を重ねて出す
	children?: React.ReactNode;
};

// 待っている / 受け付けるものを重ねている / 受け付けないものを重ねている
type DragState = "idle" | "over" | "reject";

// ファイルのドラッグか。パネルのタブなどファイル以外のドラッグには反応しない
const hasFiles = ( dataTransfer: DataTransfer ): boolean => {

	for ( const type of dataTransfer.types ) {

		if ( type === 'Files' ) {

			return true;

		}

	}

	return false;

};

// ドラッグ中のファイルの MIME 型の一覧。重ねている間は名前が読めず、型だけが分かる
const getDraggingMimeTypes = ( dataTransfer: DataTransfer ): string[] => {

	const mimeTypes: string[] = [];

	for ( const item of dataTransfer.items ) {

		if ( item.kind !== 'file' ) {

			continue;

		}

		mimeTypes.push( item.type );

	}

	return mimeTypes;

};

// ファイルを落とす場所。children が無いときは点線の枠で、あるときは children 全体で受ける
export const DropZone = ( props: DropZoneProps ) => {

	const [ dragState, setDragState ] = useState<DragState>( "idle" );

	// 子の要素へ出入りするたびに dragenter / dragleave が届くので、入った深さを数えて外へ出たときだけ待つ状態に戻す
	const depthRef = useRef( 0 );

	const rule = parseAccept( props.accept );

	/*-------------------------------
		ドラッグの受け取り
	-------------------------------*/

	const onDragEnter = ( event: React.DragEvent<HTMLDivElement> ) => {

		if ( ! hasFiles( event.dataTransfer ) ) {

			return;

		}

		event.preventDefault();
		depthRef.current += 1;

		const mimeTypes = getDraggingMimeTypes( event.dataTransfer );

		if ( isDragAcceptable( mimeTypes, rule ) ) {

			setDragState( "over" );

		} else {

			setDragState( "reject" );

		}

	};

	// 既定の動作（ブラウザがファイルを開く）を止めないと drop が届かない
	const onDragOver = ( event: React.DragEvent<HTMLDivElement> ) => {

		if ( ! hasFiles( event.dataTransfer ) ) {

			return;

		}

		event.preventDefault();
		event.dataTransfer.dropEffect = 'copy';

	};

	const onDragLeave = ( event: React.DragEvent<HTMLDivElement> ) => {

		if ( ! hasFiles( event.dataTransfer ) ) {

			return;

		}

		depthRef.current -= 1;

		if ( depthRef.current > 0 ) {

			return;

		}

		depthRef.current = 0;
		setDragState( "idle" );

	};

	// 落とした後は名前も読めるので、MIME 型と拡張子で判定し直して受け付けるものと受け付けないものに分ける
	const onDrop = ( event: React.DragEvent<HTMLDivElement> ) => {

		if ( ! hasFiles( event.dataTransfer ) ) {

			return;

		}

		event.preventDefault();
		depthRef.current = 0;
		setDragState( "idle" );

		const accepted: File[] = [];
		const rejected: File[] = [];

		for ( const file of event.dataTransfer.files ) {

			if ( isFileAccepted( file.name, file.type, rule ) ) {

				accepted.push( file );

			} else {

				rejected.push( file );

			}

		}

		let dropped = accepted;

		if ( ! props.multiple ) {

			dropped = accepted.slice( 0, 1 );

		}

		if ( dropped.length > 0 ) {

			props.onDrop( dropped );

		}

		if ( rejected.length > 0 && props.onReject ) {

			props.onReject( rejected );

		}

	};

	/*-------------------------------
		表示
	-------------------------------*/

	let label = props.label;

	if ( dragState === "reject" ) {

		label = props.rejectLabel ?? "Unsupported file";

	}

	if ( props.children !== undefined ) {

		let overlay: React.ReactNode = null;

		if ( dragState !== "idle" ) {

			overlay = <div className={style.overlay} data-state={dragState}>
				<div className={style.label}>{label}</div>
			</div>;

		}

		return <div className={style.container} onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
			{props.children}
			{overlay}
		</div>;

	}

	let hint: React.ReactNode = null;

	if ( props.hint !== undefined && dragState !== "reject" ) {

		hint = <div className={style.hint}>{props.hint}</div>;

	}

	return <div className={style.dropZone} data-state={dragState} onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
		<div className={style.label}>{label}</div>
		{hint}
	</div>;

};
