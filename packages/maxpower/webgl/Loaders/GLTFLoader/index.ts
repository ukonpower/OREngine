import { EventEmitter } from 'basepower';

import { Mesh } from '../../../core/Components/Mesh';
import { Entity } from '../../../core/Entity';
import { Geometry } from '../../../core/Geometry';
import { GL, GLBackend } from '../../backend/GLBackend';
import { Material } from '../../Material';


import { GLTFFormat, GLTFBufferView, GLTFNode } from './gltf';
import gltfFrag from './shaders/gltf.fs';
import gltfVert from './shaders/gltf.vs';

import type { EngineContract } from '../../../core/Contracts/EngineContract';
import type { GLTF, GLTFLoaderContract } from '../../../core/Contracts/GLTFLoaderContract';
import type { RendererContract } from '../../../core/Contracts/RendererContract';
import type { RenderCore } from '../../Renderer/RenderCore';

// 読むのに使うのは描画の土台（RenderCore）の backend と createEntity だけなので、Renderer と LiteRenderer のどちらのエンジンでも読めるようにする
type GLTFLoaderEngine = EngineContract<RenderCore & RendererContract>;

const GLB_HEADER_LENGTH = 12;
const GLB_CHUNK_HEADER_LENGTH = 8;

const type2Size = ( type: string ) => {

	switch ( type ) {

	case "VEC2":
		return 2;
	case "VEC3":
		return 3;
	case "VEC4":
		return 4;
	case "SCALAR":
		return 1;
	default:
		return 1;

	}

};

const translateAttributeName = ( name: string )=> {

	switch ( name ) {

	case "TEXCOORD_0":
		return "uv";
	default:
		return name.toLowerCase();

	}

};

export class GLTFLoader extends EventEmitter implements GLTFLoaderContract {

	private _engine: GLTFLoaderEngine;

	constructor( engine: GLTFLoaderEngine ) {

		super();

		this._engine = engine;

	}

	private get backend(): GLBackend {

		return this._engine.renderer.backend;

	}

	public async load( path: string ): Promise<GLTF> {

		const res = await fetch( path );

		const data = await res.arrayBuffer();

		const textDecoder = new TextDecoder();

		const glbMagic = textDecoder.decode( new Uint8Array( data, 0, 4 ) );

		const buffers: Map<number, ArrayBuffer> = new Map();

		let json: GLTFFormat | null = null;

		if ( glbMagic == "glTF" ) {

			const dataView = new DataView( data );

			const jsonOffset = GLB_HEADER_LENGTH;

			const jsonHeader = {
				length: dataView.getUint32( jsonOffset, true ),
				type: dataView.getUint32( jsonOffset + 4, true )
			};

			if ( jsonHeader.type == 0x4E4F534A ) {

				const jsonBodyOffset = GLB_HEADER_LENGTH + GLB_CHUNK_HEADER_LENGTH;

				json = JSON.parse( textDecoder.decode( new Uint8Array( data, jsonBodyOffset, jsonHeader.length ) ) );

			}

			if ( data.byteLength > GLB_CHUNK_HEADER_LENGTH + jsonHeader.length + GLB_HEADER_LENGTH ) {

				const bufferOffset = GLB_HEADER_LENGTH + GLB_CHUNK_HEADER_LENGTH + jsonHeader.length;

				const bufferHeader = {
					length: dataView.getUint32( bufferOffset, true ),
					type: dataView.getUint32( bufferOffset + 4, true )
				};

				if ( bufferHeader.type == 0x004E4942 ) {

					const bufferBodyOffset = bufferOffset + GLB_CHUNK_HEADER_LENGTH;

					const buffer = data.slice( bufferBodyOffset, bufferBodyOffset + bufferHeader.length );

					buffers.set( 0, buffer );

				}

			}

		} else {

			json = JSON.parse( textDecoder.decode( new Uint8Array( data ) ) );

		}

		if ( ! json ) {

			throw new Error( "" );

		}

		const gltfJson = json;

		const getBuffer = ( bufferView: GLTFBufferView ) => {

			const buffer = buffers.get( bufferView.buffer );

			if ( buffer ) {

				return buffer.slice( bufferView.byteOffset, bufferView.byteOffset + bufferView.byteLength );

			}

			return null;

		};

		// buffers

		const parsedAccessors = new Map<number, {buffer: ArrayBuffer, type: string}>();

		if ( json.accessors ) {

		  json.accessors.forEach( ( accessor, i ) => {

				const { type } = accessor;

				if ( ! gltfJson.bufferViews ) return;

				const bufferView = gltfJson.bufferViews[ accessor.bufferView ];

				const buffer = getBuffer( bufferView );

				if ( buffer ) {

					parsedAccessors.set( i, {
						type,
						buffer
					} );

				}

			} );

		}

		// images

		const parsedImages = new Map<number, HTMLImageElement>();

		const imgPrmList = ( gltfJson.images || [] ).map( ( img, i ) => {

			return new Promise( ( resolve ) => {

				if ( img.bufferView !== undefined ) {

					if ( ! gltfJson.bufferViews ) return;

					const bufferView = gltfJson.bufferViews[ img.bufferView ];

					const buffer = getBuffer( bufferView );

					if ( buffer ) {

						const blb = new Blob( [ new Uint8Array( buffer ) ], { type: img.mimeType } );

						const imgElm = new Image();

						imgElm.onload = () => {

							resolve( img );

						};

						imgElm.src = URL.createObjectURL( blb );

						parsedImages.set( i, imgElm );

					}

				}

			} );

		} );

		await Promise.all( imgPrmList );

		// materials

		const parsedMaterials = new Map<number, Material>();

		// 色を持つスロット（baseColor・emissive）は srgb を立てる。画像は sRGB で、サンプリング時にハードウェアが linear へ戻す
		const getTexture = ( index: number, srgb?: boolean ) => {

			if ( ! gltfJson.textures ) return null;

			const gltfTexture = gltfJson.textures[ index ];

			if ( gltfTexture ) {

				const texture = this.backend.createTexture();

				if ( srgb ) {

					texture.setting( { internalFormat: GL.SRGB8_ALPHA8 } );

				}

				const source = parsedImages.get( gltfTexture.source );

				if ( source ) {

					texture.attach( source, true );

					return texture;

				}

			}

			return null;

		};

		if ( gltfJson.materials ) {

			gltfJson.materials.forEach( ( mat, i ) => {

				const material = new Material( {
					name: mat.name,
					frag: gltfFrag,
					vert: gltfVert,
				} );

				// normal

				if ( mat.normalTexture ) {

					const tex = getTexture( mat.normalTexture.index );

					if ( tex ) {

						material.uniforms.uNormalMap = {
							value: tex,
							type: "1i"
						};

						material.defines[ "USE_NORMAL_MAP" ] = "";

					}

				}

				// pbr

				if ( mat.pbrMetallicRoughness ) {

					const pbr = mat.pbrMetallicRoughness;

					// base color

					if ( pbr.baseColorFactor ) {

						material.uniforms.uBaseColor = {
							value: pbr.baseColorFactor,
							type: "4fv"
						};

						material.defines[ "USE_COLOR" ] = "";

					}

					if ( pbr.baseColorTexture ) {

						const tex = getTexture( pbr.baseColorTexture.index, true );

						if ( tex ) {

							material.uniforms.uBaseColorMap = {
								value: tex,
								type: "1i"
							};

							material.defines[ "USE_COLOR_MAP" ] = "";

						}

					}

					// metalness roughness

					if ( pbr.roughnessFactor !== undefined ) {

						material.uniforms.uRoughness = {
							value: pbr.roughnessFactor,
							type: "1f"
						};

						material.defines[ "USE_ROUGHNESS" ] = "";

					}

					if ( pbr.metallicFactor !== undefined ) {

						material.uniforms.uMetalness = {
							value: pbr.metallicFactor,
							type: "1f"
						};

						material.defines[ "USE_METALNESS" ] = "";

					}

					if ( pbr.metallicRoughnessTexture ) {

						const tex = getTexture( pbr.metallicRoughnessTexture.index );

						if ( tex ) {

							material.uniforms.uMRMap = {
								value: tex,
								type: "1i"
							};

							material.defines[ "USE_MR_MAP" ] = "";

						}

					}

				}

				// emission

				if ( mat.emissiveFactor ) {

					material.uniforms.uEmission = {
						value: mat.emissiveFactor,
						type: "3fv"
					};

					material.defines[ "USE_EMISSION" ] = "";

				}

				if ( mat.emissiveTexture ) {

					const tex = getTexture( mat.emissiveTexture.index, true );

					if ( tex ) {

						material.uniforms.uEmissionMap = {
							value: tex,
							type: "1i"
						};

						material.defines[ "USE_EMISSION_MAP" ] = "";

					}

				}

				// occlusion

				if ( mat.occlusionTexture ) {

					// 色ではないので srgb を立てずに読む
					const tex = getTexture( mat.occlusionTexture.index );

					if ( tex ) {

						let strength = 1;

						if ( mat.occlusionTexture.strength !== undefined ) {

							strength = mat.occlusionTexture.strength;

						}

						material.uniforms.uOcclusionMap = {
							value: tex,
							type: "1i"
						};

						material.uniforms.uOcclusionStrength = {
							value: strength,
							type: "1f"
						};

						material.defines[ "USE_OCCLUSION_MAP" ] = "";

					}

				}

				// extensions

				if ( mat.extensions ) {

					if ( mat.extensions.KHR_materials_unlit ) {

						material.defines[ "USE_UNLIT" ] = "";

					}

					if ( mat.extensions.KHR_materials_emissive_strength ) {

						material.uniforms.uEmissionStrength = {
							value: mat.extensions.KHR_materials_emissive_strength.emissiveStrength,
							type: "1fv"
						};

						material.defines[ "USE_EMISSION_STRENGTH" ] = "";

					}

				}

				parsedMaterials.set( i, material );

			} );

		}

		// meshes

		const parsedMeshes = new Map<number, {geometry: Geometry, material: Material}[]>();

		if ( gltfJson.meshes ) {

			gltfJson.meshes.forEach( ( mesh, i ) => {

				const { primitives } = mesh;

				parsedMeshes.set( i, primitives.map( primitive => {

					const geometry = new Geometry();

					Object.keys( primitive.attributes ).forEach( attributeName => {

						const accesorIndex = ( primitive.attributes as any )[ attributeName ];

						const buffer = parsedAccessors.get( accesorIndex );

						if ( buffer ) {

							geometry.setAttribute( translateAttributeName( attributeName ), new Float32Array( buffer.buffer ), type2Size( buffer.type ) );

						}

					} );

					if ( primitive.indices !== undefined ) {

						const indexBuffer = parsedAccessors.get( primitive.indices );

						if ( indexBuffer ) {

							geometry.setAttribute( "index", new Uint16Array( indexBuffer.buffer ), 1 );

						}

					}

					let material : Material | null = null;

					if ( primitive.material !== undefined ) {

						const mat = parsedMaterials.get( primitive.material );

						if ( mat ) {

							material = mat;

						}

					}

					if ( ! material ) {

						material = new Material();

					}

					if ( geometry.attributes.has( "tangent" ) ) {

						material.defines[ "USE_TANGENT" ] = "";

					}

					return {
						geometry,
						material
					};

				} ) );

			} );

		}

		const parsedNode = new Map<number, Entity>();

		const createEntity = ( ( nodeNum: number, node: GLTFNode ) => {

			const entity = this._engine.createEntity();

			// transform

			if ( node.translation ) entity.position.set( node.translation[ 0 ], node.translation[ 1 ], node.translation[ 2 ] );
			if ( node.rotation ) entity.quaternion.set( node.rotation[ 0 ], node.rotation[ 1 ], node.rotation[ 2 ], node.rotation[ 3 ] );
			if ( node.scale ) entity.scale.set( node.scale[ 0 ], node.scale[ 1 ], node.scale[ 2 ] );

			// mesh

			const meshList = parsedMeshes.get( node.mesh );

			entity.name = node.name;

			if ( meshList ) {

				if ( meshList.length == 1 ) {

					const mesh = meshList[ 0 ];

					const meshComponent = entity.addComponent( Mesh );
					meshComponent.geometry = mesh.geometry;
					meshComponent.material = mesh.material;

				} else {

					meshList.forEach( ( mesh, i ) => {

						const meshPartEntity = this._engine.createEntity();
						meshPartEntity.name = node.name + "_" + i;
						const meshComponent = meshPartEntity.addComponent( Mesh );
						meshComponent.geometry = mesh.geometry;
						meshComponent.material = mesh.material;

						entity.add( meshPartEntity );

					} );

				}

			}

			// children

			if ( node.children ) {

				node.children.forEach( childNodeNum => {

					const nodeEntity = parsedNode.get( childNodeNum );

					if ( nodeEntity ) {

						entity.add( nodeEntity );

					} else {

						if ( gltfJson.nodes ) {

							entity.add( createEntity( childNodeNum, gltfJson.nodes[ childNodeNum ] ) );

						}

					}

				} );

			}

			parsedNode.set( nodeNum, entity );

			return entity;

		} );

		if ( gltfJson.nodes ) gltfJson.nodes.forEach( ( node, i ) => {

			createEntity( i, node );

		} );

		const scene = this._engine.createEntity();

		const sceneNode = gltfJson.scenes && gltfJson.scenes[ 0 ];

		if ( sceneNode && sceneNode.nodes ) {

			sceneNode.nodes.forEach( nodeNum => {

				const entity = parsedNode.get( nodeNum );

				if ( entity ) {

					scene.add( entity );

				}

			} );

		}

		return {
			scene
		};

	}

}
