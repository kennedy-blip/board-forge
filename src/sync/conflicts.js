export function resolveRecordConflict(local,remote){
 if(!local)return {record:remote,winner:'remote',conflict:false};
 if(!remote)return {record:local,winner:'local',conflict:false};
 if((remote.rev||0)>(local.rev||0))return {record:remote,winner:'remote',conflict:true};
 return {record:local,winner:'local',conflict:(remote.rev||0)!==(local.rev||0)||JSON.stringify(local)!==JSON.stringify(remote)};
}
