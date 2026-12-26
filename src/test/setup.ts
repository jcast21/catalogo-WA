import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// Las rutas lazy cargan chunks bajo demanda: el primer findBy de cada archivo puede tardar.
configure({ asyncUtilTimeout: 5000 })

afterEach(() => {
  cleanup()
})
