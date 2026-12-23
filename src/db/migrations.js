import { DB_VERSION,STORE_DEFINITIONS,STORE_NAMES } from './schema.js';
function createStore(db,name,definition){
 const store=db.createObjectStore(name,{keyPath:definition.keyPath});
 for(const [index,keyPath] of definition.indexes)store.createIndex(index,keyPath,{unique:false});
}
export function migrate(db,transaction,oldVersion){
 if(oldVersion<1){
  for(const name of STORE_NAMES)if(!db.objectStoreNames.contains(name))createStore(db,name,STORE_DEFINITIONS[name]);
 }
 if(db.version!==DB_VERSION)throw new Error('Unsupported Board Forge database version.');
 return transaction;
}
export function verifySchema(db){
 const actual=[...db.objectStoreNames].sort(),expected=[...STORE_NAMES].sort();
 if(actual.length!==expected.length||actual.some((name,i)=>name!==expected[i]))throw new Error('BOARD_FORGE_SCHEMA_STORE_MISMATCH');
 for(const [name,definition] of Object.entries(STORE_DEFINITIONS)){
  const tx=db.transaction(name,'readonly'),store=tx.objectStore(name);
  for(const [index] of definition.indexes)if(!store.indexNames.contains(index))throw new Error('BOARD_FORGE_SCHEMA_INDEX_MISSING:'+name+':'+index);
 }
 return true;
}
