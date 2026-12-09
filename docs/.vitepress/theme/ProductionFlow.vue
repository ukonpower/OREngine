<template>
	<figure class="or-flow">
		<div class="or-flow__row">
			<div class="or-flow__col">
				<div class="or-flow__box">
					<p class="or-flow__name">エディタ（ブラウザ）</p>
					<p class="or-flow__note">エンティティの配置・フィールドの値・キーフレーム</p>
				</div>
				<div class="or-flow__box">
					<p class="or-flow__name">コードエディタ</p>
					<p class="or-flow__note">コンポーネント（TypeScript）・シェーダー（GLSL / WGSL）</p>
				</div>
			</div>
			<div class="or-flow__arrow" aria-hidden="true">
				<span>⇄</span>
				<span>→</span>
			</div>
			<div class="or-flow__box or-flow__box--files">
				<p class="or-flow__name"><code>project/</code></p>
				<p class="or-flow__note"><code>scenes/*.json</code>（シーン）</p>
				<p class="or-flow__note"><code>Resources/</code>（コンポーネント・シェーダー・テクスチャ）</p>
			</div>
			<div class="or-flow__arrow" aria-hidden="true">
				<span>→</span>
				<code>player:build</code>
			</div>
			<div class="or-flow__box">
				<p class="or-flow__name"><code>out.html</code></p>
				<p class="or-flow__note">自己解凍する HTML ファイル1つ</p>
			</div>
		</div>
		<figcaption>エディタとコードエディタで <code>project/</code> のファイルを編集し、<code>npm run player:build</code> で <code>out.html</code> に出力する流れ</figcaption>
	</figure>
</template>
