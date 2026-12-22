declare module '*.glb' {
  const gzip: Uint8Array<ArrayBuffer>
  export default gzip
}

declare module '*.webp' {
  const dataURL: string
  export default dataURL
}

declare module '*.png' {
  const dataURL: string
  export default dataURL
}

declare module '*.wav' {
  const pcm: Uint8Array<ArrayBuffer>
  export default pcm
}
