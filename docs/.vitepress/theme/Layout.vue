<script setup lang="ts">
import { computed } from 'vue';
import { useData } from 'vitepress';
import DefaultTheme from 'vitepress/theme-without-fonts';

import GitHubIcon from './GitHubIcon.vue';

import type { OREngineThemeConfig } from '../config';
import type { DefaultTheme as DefaultThemeConfig } from 'vitepress';

const { theme, page } = useData<OREngineThemeConfig>();

// サイドバーの区分名と、今のページの題を「はじめに › インストール」の形で返す
const breadcrumb = computed( () => {

	// index.md のページは、サイドバーでは /guide/ の形のリンクになる
	const current = '/' + page.value.relativePath.replace( /\.md$/, '' ).replace( /(^|\/)index$/, '$1' );

	// サイドバーはナビの区分ごとに分けている（/guide/ なら /guide/ のサイドバー）
	const sidebars = ( theme.value.sidebar ?? {} ) as DefaultThemeConfig.SidebarMulti;
	const key = Object.keys( sidebars ).find( ( k ) => current.startsWith( k ) );
	const sidebar = key ? sidebars[ key ] : null;

	if ( ! Array.isArray( sidebar ) ) return null;

	for ( const group of sidebar ) {

		const item = group.items?.find( ( i ) => i.link === current );

		if ( item ) return { group: group.text, title: item.text };

	}

	return null;

} );
</script>

<template>
	<DefaultTheme.Layout>
		<template #nav-bar-content-after>
			<div class="or-nav-extra">
				<span class="or-nav-extra__version">v{{ theme.version }}</span>
				<a class="or-nav-extra__link" :href="theme.githubUrl" target="_blank" rel="noreferrer" aria-label="GitHub">
					<GitHubIcon />
				</a>
			</div>
		</template>
		<template #doc-before>
			<p v-if="breadcrumb" class="or-breadcrumb">{{ breadcrumb.group }} › {{ breadcrumb.title }}</p>
		</template>
	</DefaultTheme.Layout>
</template>
