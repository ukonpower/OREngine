// トーンマップ前のHDRシーンから輝度を抜く。しきい値は露出を掛けた後の明るさと比べる（露出で画面が明るくなれば、光る範囲もそれに従う）

@fragment
fn fsMain( input: FullscreenOutput ) -> @location(0) vec4f {

	let color = textureSampleLevel( uSceneHdr, ppSampler, input.uv, 0.0 ).xyz * textureLoad( uExposureTex, vec2i( 0 ), 0 ).x;

	return vec4f( max( color - pp.uThreshold, vec3f( 0.0 ) ) * pp.uBrightness, 1.0 );

}
