import assert from 'node:assert/strict'
import test from 'node:test'
import {MeshStandardMaterial} from 'three'
import {rubberPixels,rubberFinish,rubberTileSize} from '../src/rubber.ts'
import {fields} from '../src/layout.ts'
test('rubber chips are deterministic, microscopic and have variable slopes',()=>{
 const bytes=rubberPixels(32,8)
 assert.deepEqual(bytes,rubberPixels(32,8))
 assert.equal(bytes.length,32*32*4)
 const range=(k)=>Math.max(...bytes.filter((_,i)=>i%4===k))-Math.min(...bytes.filter((_,i)=>i%4===k))
 assert.ok(range(0)>30&&range(1)>30&&range(2)>100)
 assert.ok(rubberTileSize/54<.01)
})
test('shared matte layer composes with existing terrain shader, leaving the pitch alone',()=>{
 const plain=new MeshStandardMaterial()
 const track=new MeshStandardMaterial()
 track.customProgramCacheKey=()=> 'site-track'
 track.onBeforeCompile=shader=>{shader.fragmentShader+='\n// existing track shader'}
 const mock=()=>({uniforms:{}, vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>'})
 rubberFinish(plain)
 rubberFinish(track,fields[0])
 const a=mock(),b=mock()
 plain.onBeforeCompile(a,null)
 track.onBeforeCompile(b,null)
 assert.ok(plain.roughness>.97)
 assert.match(track.customProgramCacheKey(),/^site-track-EPDM-field$/)
 assert.ok(b.fragmentShader.includes('existing track shader')&&b.fragmentShader.includes('epdmOutside'))
 assert.equal(b.uniforms.epdmMap.value,a.uniforms.epdmMap.value)
 assert.ok(a.uniforms.epdmMap.value.generateMipmaps)
})
