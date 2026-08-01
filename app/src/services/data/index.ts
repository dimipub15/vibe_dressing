import { firebaseService } from './firebaseService'
import type { DataService } from './DataService'

// Every screen imports `dataService` from here and knows nothing about the backend.
export const dataService: DataService = firebaseService

export type { DataService }
