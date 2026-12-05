vec3 refDir = reflect( -geo.viewDir, geo.normal );
float dNV = clamp( dot( geo.normal, geo.viewDir ), 0.0, 1.0 );
float EF = mix( fresnel( dNV ), 1.0, mat.metallic );

// 環境の鏡面反射に置き換わる割合。直接光も含め diffuse / specular を同じ割合で減らす
vec3 envReflect = EF * mat.specularColor * mat.envMapIntensity;

// 拡散の環境光も直接光と同じく、表から返す分と裏から抜けてくる分を transmission で混ぜる
vec3 envIrradiance = mix( getPmrem( uEnvMap, geo.normal, 1.0 ), getPmrem( uEnvMap, -geo.normal, 1.0 ), mat.transmission );

diffuse = ( diffuse + envIrradiance * mat.diffuseColor * mat.envMapIntensity ) * ( 1.0 - envReflect );
// 鏡面反射に入ってくる光。SSR が当たった分は画面に映っている物を使う（ssrHit / ssrWeight は deferredShading.fs が用意する）
specular = mix( specular, mix( getPmrem( uEnvMap, refDir, mat.roughness ), ssrHit, ssrWeight ), envReflect );