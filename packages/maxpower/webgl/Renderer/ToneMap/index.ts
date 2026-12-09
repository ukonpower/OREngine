import type { ToneMapType } from '../../../core/Contracts/RenderViewContract';

// tonemap.module.glsl の式を選ぶ define。オフなら何も足さず、toneMap は linear→sRGB だけになる
export const toneMapDefines = ( enabled: boolean, type: ToneMapType ): { [ name: string ]: string } => {

	if ( ! enabled ) return {};

	return { TONEMAP: '', [ 'TONEMAP_' + type.toUpperCase() ]: '' };

};
