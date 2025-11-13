import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import EventEmitter from './EventEmitter.js'

export default class Resources extends EventEmitter {
    constructor(sources) {
        super()

        this.sources = sources
        this.items = {}
        this.toLoad = this.sources.length
        this.loaded = 0

        this.setLoaders()
        this.startLoading()
    }

    setLoaders() {
        this.loaders = {}
        this.loaders.gltfLoader = new GLTFLoader()
        this.loaders.textureLoader = new THREE.TextureLoader()
        this.loaders.cubeTextureLoader = new THREE.CubeTextureLoader()
    }

    startLoading() {
        for (const source of this.sources) {
            //console.log(`⏳ Cargando recurso: ${source.name} desde ${source.path}`);

            if (source.type === 'gltfModel') {
                // Primero comprobamos la respuesta del servidor para evitar que GLTFLoader
                // intente parsear HTML (index.html/404) y provoque un SyntaxError.
                fetch(source.path)
                    .then(async (res) => {
                        if (!res.ok) {
                            console.error(`❌ HTTP ${res.status} al solicitar ${source.path} para ${source.name}`)
                            const text = await res.text().catch(() => '')
                            console.error(text.substring(0, 500))
                            return
                        }

                        const contentType = (res.headers.get('content-type') || '').toLowerCase()

                        // Diferenciar entre GLB (binario) y GLTF (JSON con archivos externos)
                        const isGlb = source.path.toLowerCase().endsWith('.glb') || contentType.includes('model/gltf-binary') || contentType.includes('application/octet-stream')
                        const isGltfJson = source.path.toLowerCase().endsWith('.gltf') || contentType.includes('model/gltf+json') || contentType.includes('application/json')

                        try {
                            if (isGlb) {
                                const arrayBuffer = await res.arrayBuffer()
                                // GLB: pasar ArrayBuffer
                                this.loaders.gltfLoader.parse(
                                    arrayBuffer,
                                    source.path,
                                    (file) => this.sourceLoaded(source, file),
                                    (error) => {
                                        console.error(`❌ Error al parsear GLB ${source.name} desde ${source.path}`)
                                        console.error(error)
                                    }
                                )
                            } else if (isGltfJson) {
                                // GLTF JSON: obtener texto y pasar el JSON/texto a parse
                                const text = await res.text()
                                // usar la carpeta del gltf como base para recursos externos
                                const pathParts = source.path.split('/')
                                pathParts.pop()
                                const resourcePath = pathParts.join('/') + '/'

                                this.loaders.gltfLoader.parse(
                                    text,
                                    resourcePath,
                                    (file) => this.sourceLoaded(source, file),
                                    (error) => {
                                        console.error(`❌ Error al parsear GLTF ${source.name} desde ${source.path}`)
                                        console.error(error)
                                    }
                                )
                            } else {
                                // Probablemente HTML/texto que no es JSON válido
                                const text = await res.text().catch(() => '')
                                console.error(`❌ Respuesta inesperada al cargar ${source.name} desde ${source.path} — content-type: ${contentType}`)
                                console.error(text.substring(0, 500))
                            }
                        } catch (err) {
                            console.error(`❌ Error al procesar modelo ${source.name} desde ${source.path}`)
                            console.error(err)
                        }
                    })
                    .catch((error) => {
                        console.error(`❌ Error de red al cargar ${source.name} desde ${source.path}`)
                        console.error(error)
                    })
            } else if (source.type === 'texture') {
                this.loaders.textureLoader.load(
                    source.path,
                    (file) => {
                        this.sourceLoaded(source, file)
                    },
                    undefined,
                    (error) => {
                        console.error(`❌ Error al cargar textura ${source.name} desde ${source.path}`)
                        console.error(error)
                    }
                )
            } else if (source.type === 'cubeTexture') {
                this.loaders.cubeTextureLoader.load(
                    source.path,
                    (file) => {
                        this.sourceLoaded(source, file)
                    },
                    undefined,
                    (error) => {
                        console.error(`❌ Error al cargar cubemap ${source.name} desde ${source.path}`)
                        console.error(error)
                    }
                )
            }
        }
    }

    sourceLoaded(source, file) {
        this.items[source.name] = file
        this.loaded++

        const percent = Math.floor((this.loaded / this.toLoad) * 100)
        window.dispatchEvent(new CustomEvent('resource-progress', { detail: percent }))

        if (this.loaded === this.toLoad) {
            window.dispatchEvent(new CustomEvent('resource-complete'))
            this.trigger('ready')
        }
    }
}
