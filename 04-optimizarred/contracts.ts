// Public type projection of the original validated contracts. No runtime I/O.
export type SamplePoint = {at:string;value:number};
export type MonitoringPoint = SamplePoint & {samples:number};
export type DiagnosticId = "net.ip"|"gateway.ping"|"gateway.mtu"|"dns.resolve"|"reference.ping"|"traceroute.route"|"nat.public-ip"|"speed.download";
export type DiagnosticMetric = {key:string;value:number;unit:string};
export type OptimizationFinding = {id:string;severity:"alta"|"media"|"informativa";confidence:"confirmado"|"probable"|"pendiente";evidenceIds:string[]; title:string;evidence:string;recommendation:string;impact:string;benefit:string;risk:string;proposedChange:string;reversible:boolean;requirements:string[]};
export type OptimizationSource = {id:"gateway.ping"|"reference.ping"|"gateway.mtu"|"nat.public-ip"|"dns.resolve"|"devices.scan"|"routers.wan";status:"conocido"|"pendiente"|"no-disponible";observedAt:string|null;detail:string};
export type OptimizationReport = {findings:OptimizationFinding[];sources:OptimizationSource[];evaluatedAt:string;limitations:string};
type Confidence = "observado"|"configurado"|"inferido";
type Medium = "ethernet"|"wifi"|"desconocido";
export type TopologyNode = {id:string;kind:"host"|"gateway"|"device"|"ont"|"isp"|"mesh";tier:number;label:string;address:string|null;confidence:Confidence;detail:string;vendor:string|null;mac:string|null;randomized:boolean;hostname:string|null;network:string|null};
export type TopologyLink = {id:string;from:string;to:string;medium:Medium;confidence:Confidence;evidence:string};
export type RouterReading = {collectedAt:string;loginUrl:string;capabilities:readonly unknown[];pageTitles:readonly string[];server:string|null;device:{model:string|null;hardware:string|null;firmware:string|null;uptimeSeconds:number|null}|null;wan:{ipv4:string|null;gateway:string|null;mode:string|null;dns:readonly string[]}|null;clients:readonly {name:string|null;mac:string|null;ip:string|null;online:boolean;medium:string|null;frequency:string|null;guest:boolean;hilink:boolean;manufacturer:string|null;downRateKbps:number|null;upRateKbps:number|null;rxKilobytes:number|null;txKilobytes:number|null;leaseSeconds:number|null}[];mesh:readonly {mac:string;type:string|null;active:boolean;clients:readonly {mac:string;name:string|null;active:boolean}[]}[];sections:readonly unknown[]};
