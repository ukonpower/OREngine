import { Profiler } from '../../Profiler';
import { AgentCommandError } from '../Command';

import type { ProfileResult } from '../../Profiler';
import type { AgentCommandContext, AgentCommandInput, AgentCommandTable } from '../Command';

const PROFILE_USAGE = 'profile [--time <秒> | --frame <フレーム>] [--frames <コマ数>]';

const DEFAULT_FRAMES = 60;
const MAX_FRAMES = 600;

// フレームは timeline/fps によらず 秒 × 60 で数える（Engine の frame.current と同じ）
const FRAMES_PER_SECOND = 60;

// --time（秒）か --frame（秒 × 60）。どちらも無ければ null（今の時刻・再生状態のまま測る）
const parseTime = ( input: AgentCommandInput ) => {

	const { time, frame } = input.options;

	if ( time !== undefined && frame !== undefined ) {

		throw new AgentCommandError( `--time と --frame は同時に指定できません。使い方: ${PROFILE_USAGE}` );

	}

	const raw = time ?? frame;

	if ( raw === undefined ) return null;

	const value = Number( raw );

	if ( typeof raw !== 'string' || ! Number.isFinite( value ) ) {

		throw new AgentCommandError( `${time !== undefined ? '--time は秒' : '--frame はフレーム番号（秒 × 60）'}の数値で指定してください: ${raw}` );

	}

	return time !== undefined ? value : value / FRAMES_PER_SECOND;

};

const parseFrames = ( input: AgentCommandInput ) => {

	const raw = input.options.frames;

	if ( raw === undefined ) return DEFAULT_FRAMES;

	const frames = Number( raw );

	if ( typeof raw !== 'string' || ! Number.isInteger( frames ) || frames < 1 || frames > MAX_FRAMES ) {

		throw new AgentCommandError( `--frames は 1〜${MAX_FRAMES} の整数で指定してください: ${raw}` );

	}

	return frames;

};

// 読みやすいよう ms を小数3桁に丸める
const round = ( value: unknown ): unknown => {

	if ( typeof value === 'number' ) return Math.round( value * 1000 ) / 1000;

	if ( Array.isArray( value ) ) return value.map( round );

	if ( value && typeof value === 'object' ) {

		return Object.fromEntries( Object.entries( value ).map( ( [ k, v ] ) => [ k, round( v ) ] ) );

	}

	return value;

};

// フレームの CPU の時間とパスごとの GPU の時間を、--frames フレームの平均・最大で返す。
// --time / --frame を渡すと、再生を止めてその時刻で測り、終わったら時刻と再生状態を戻す
const profile = async ( ctx: AgentCommandContext, input: AgentCommandInput ) => {

	const time = parseTime( input );
	const frames = parseFrames( input );
	const engine = ctx.engine;
	const wasPlaying = engine.frame.playing;
	const prevFrame = engine.frame.current;

	if ( time !== null ) {

		engine.stop();
		engine.seek( time * FRAMES_PER_SECOND );

	}

	let result: ProfileResult;

	try {

		result = await new Profiler( ctx.editor ).measure( frames );

	} catch ( e ) {

		throw new AgentCommandError( ( e as Error ).message );

	} finally {

		if ( time !== null ) {

			engine.seek( prevFrame );

			if ( wasPlaying ) engine.play();

		}

	}

	return round( {
		time: time ?? engine.time.code,
		playing: time === null && wasPlaying,
		...result,
	} );

};

export const profileCommands: AgentCommandTable = {
	profile,
};
