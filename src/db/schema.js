export const DB_NAME='board-forge';
export const DB_VERSION=1;
export const STORE_DEFINITIONS={
 library:{keyPath:'id',indexes:[['byKind','kind'],['byUpdated','updatedMs'],['byResult','result'],['byCollection','collectionId']]},
 moves:{keyPath:'id',indexes:[['byGamePly',['gameId','plyIndex']],['byGame','gameId']]},
 positions:{keyPath:'id',indexes:[['byKind','kind'],['byFenKey','fenKey'],['byUpdated','updatedMs']]},
 revisions:{keyPath:'id',indexes:[['bySeq','seq'],['byCreated','createdAtMs']]},
 vaultState:{keyPath:'key',indexes:[['byKind','kind'],['byNextAttempt','nextAttemptAtMs']]}
};
export const STORE_NAMES=Object.freeze(Object.keys(STORE_DEFINITIONS));
