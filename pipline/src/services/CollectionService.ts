import {CollectionSnapshot, Passage} from "../../types.ts"
import {buildIndex} from "./IndexingService.ts";

// data class
// collection class is going to store [(passage + indexing)....] the data in collection
export class CollectionService {

    private collections = new Map<string, CollectionSnapshot>();

    private globalVersion: number = 0;

    // Implement methods here

    public hasSnapshot(collectionId: string){
        return this.collections.has(collectionId);
    }

    public hasCollection(collectionId: string): boolean {
        return this.collections.has(collectionId);
    }

    public getSnapshot(collectionId: string): CollectionSnapshot {
        const snapshot = this.collections.get(collectionId);

        if (!snapshot) {
            throw new Error("Collection not found");
        }

        return snapshot;
    }

    public getGlobalVersion():number{
        return this.globalVersion;
    }

    public async createCollection(collectionId: string, passages: Passage[]): Promise<CollectionSnapshot> {

        // 1. Check whether the collection already exists
        if (this.hasSnapshot(collectionId)) {
            throw new Error("Collection already exists");
        }

        // 2. Build index
        const index = await buildIndex(passages);

        // 3. Create snapshot
        const snapshot: CollectionSnapshot = {
            collectionId,
            version: 1,
            index
        };

        // 4. Check for concurrent creation
        if (this.hasSnapshot(collectionId)) {
            throw new Error("Collection created during indexing");
        }

        // 5. Store snapshot
        this.collections.set(collectionId, snapshot);

        // 6. Increment global version
        this.globalVersion++;

        // 7. Return snapshot
        return snapshot;
    }

    public async publishCollection(collectionId: string, passages: Passage[]): Promise<CollectionSnapshot>{
        const currentSnapshot = this.getSnapshot(collectionId)

        const index = await buildIndex(passages);
        // 3. Detect concurrent updates
        if (this.collections.get(collectionId) !== currentSnapshot) {
            throw new Error("Collection changed during indexing");
        }

        // 4. Create the new snapshot
        const snapshot: CollectionSnapshot = {
            collectionId,
            version: currentSnapshot.version + 1,
            index
        };

        // 5. Publish the new snapshot
        this.collections.set(collectionId, snapshot);

        // 6. Increment global version
        this.globalVersion++;

        return snapshot;
    }
}