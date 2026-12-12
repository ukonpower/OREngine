import style from './index.module.scss';

export type ProgressBarProps = {
	// 進み具合（0〜1）。省略すると、どこまで進んだか分からない処理として動く帯を出す
	value?: number;
};

// 時間のかかる処理の進み具合を見せる棒
export const ProgressBar = ( props: ProgressBarProps ) => {

	if ( props.value === undefined ) {

		return <div className={style.progressBar} role="progressbar" data-indeterminate="true">
			<div className={style.fill} />
		</div>;

	}

	const upper = Math.min( 1, props.value );
	const ratio = Math.max( 0, upper );

	return <div className={style.progressBar} role="progressbar" aria-valuemin={0} aria-valuemax={1} aria-valuenow={ratio}>
		<div className={style.fill} style={{ width: `${ratio * 100}%` }} />
	</div>;

};
