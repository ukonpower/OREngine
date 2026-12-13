// トーンマップ前のHDRシーンから輝度を抜く。しきい値は露出を掛けた後の明るさと比べる（露出で画面が明るくなれば、光る範囲もそれに従う）。
// 抜いた光は露出を掛ける前の単位に戻す（合成でシーンに足した後、colorCollection がもう一度露出を掛けるため）

@fragment
fn fsMain( input: FullscreenOutput ) -> @location(0) vec4f {

	let exposure = textureLoad( uExposureTex, vec2i( 0 ), 0 ).x;
	let color = textureSampleLevel( uSceneHdr, ppSampler, input.uv, 0.0 ).xyz * exposure;

	return vec4f( max( color - pp.uThreshold, vec3f( 0.0 ) ) * pp.uBrightness / exposure, 1.0 );

}
