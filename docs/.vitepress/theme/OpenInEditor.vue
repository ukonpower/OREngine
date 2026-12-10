<script setup lang="ts">
import { computed } from 'vue';
import { useData } from 'vitepress';

import { editorSceneUrl, sceneShot } from './editorScene';

import type { OREngineThemeConfig } from '../config';

// エディタのデモを別のタブで開くリンク。scene を渡すとそのシーンを開き、シーンの画像ごと押せるようにする
const props = defineProps<{
	scene?: string;
}>();

const { theme } = useData<OREngineThemeConfig>();

const href = computed( () => props.scene ? editorSceneUrl( theme.value.editorDemoUrl, props.scene ) : theme.value.editorDemoUrl );
const image = computed( () => props.scene ? sceneShot( props.scene ) : undefined );
</script>

<template>
	<a v-if="image" class="or-open" :href="href" target="_blank" rel="noreferrer">
		<img class="or-open__image" :src="image" :alt="`${scene} のシーン`">
		<span class="or-button or-button--primary">エディタのデモで開く ↗</span>
	</a>
	<p v-else class="or-open-button">
		<a class="or-button or-button--primary" :href="href" target="_blank" rel="noreferrer">エディタのデモを開く ↗</a>
	</p>
</template>
