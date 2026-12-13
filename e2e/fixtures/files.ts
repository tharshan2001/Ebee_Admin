import { fileURLToPath } from 'node:url'

export const testFiles = {
  image: fileURLToPath(new URL('../assets/test-product.png', import.meta.url)),
  receipt: fileURLToPath(new URL('../assets/test-receipt.pdf', import.meta.url)),
}
