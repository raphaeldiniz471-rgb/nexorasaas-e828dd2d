import type {ProjectContract} from "./project-contract";
export interface VisualInspectionResult{ok:boolean;score:number;issues:string[];metrics:{characterCount:number;hasBentoGrid:boolean;hasNativeSvgCharts:boolean;hasInteractiveDrawer:boolean;hasPublicShowcase:boolean;mobileResponsiveRulesPresent:boolean;desktopResponsiveRulesPresent:boolean;minimumTextContrast:number|null;hasEmptyStates:boolean;hasHardcodedDemoData:boolean;hasMountedDrawer:boolean;hasActionDispatch:boolean;hasLoadingAndErrorStates:boolean;entityFieldsCovered:boolean}}
function rgb(hex:string):[number,number,number]|null{let v=hex.trim().replace(/^#/,"");if(!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v))return null;if(v.length===3)v=v.split("").map(x=>x+x).join("");return [0,2,4].map(i=>parseInt(v.slice(i,i+2),16)) as [number,number,number]}
function lum(c:[number,number,number]):number{const x=c.map(n=>{const v=n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return x[0]*.2126+x[1]*.7152+x[2]*.0722}
function contrast(f:string,b:string):number|null{const x=rgb(f),y=rgb(b);if(!x||!y)return null;const a=lum(x),z=lum(y);return (Math.max(a,z)+.05)/(Math.min(a,z)+.05)}
export function inspectVisualIntegrity(files:Record<string,string>,c:ProjectContract):VisualInspectionResult{
 const issues:string[]=[],css=files["styles/generative.css"]??"",shell=files["ui/AppShell.tsx"]??"",main=files["ui/MainInterface.tsx"]??files["ui/BentoDashboard.tsx"]??"",showcase=files["ui/PublicShowcase.tsx"]??"",drawer=files["ui/OperationsDrawer.tsx"]??"";
 const characterCount=Object.entries(files).filter(([p])=>p.startsWith("ui/")||p.startsWith("styles/")).reduce((n,[,v])=>n+v.length,0);
 const hasBentoGrid=/nu-module-layout|nu-bento-grid/.test(main+css),hasNativeSvgCharts=/<svg/.test(main)&&/<path/.test(main),hasInteractiveDrawer=/role="dialog"/.test(drawer)&&/onClose/.test(drawer)&&/<form/.test(drawer),hasPublicShowcase=/nu-hero/.test(showcase)&&/nu-public-grid/.test(showcase),mobileResponsiveRulesPresent=/@media\s*\(\s*max-width\s*:\s*640px\s*\)/.test(css),desktopResponsiveRulesPresent=/@media\s*\(\s*min-width\s*:\s*641px\s*\)/.test(css);
 if(!shell.includes("nu-shell"))issues.push("APP_SHELL_MISSING");
 if(!main.includes("nu-module-layout"))issues.push("PROMPT_DERIVED_MAIN_INTERFACE_MISSING");
 if(!hasInteractiveDrawer&&!/<button|<input|<select/.test(main))issues.push("INTERACTIVE_COMPONENTS_MISSING");
 if(!hasPublicShowcase)issues.push("PUBLIC_SHOWCASE_MISSING");
 if(!mobileResponsiveRulesPresent)issues.push("MISSING_MOBILE_LAYOUT_RULES");
 if(!desktopResponsiveRulesPresent)issues.push("MISSING_DESKTOP_LAYOUT_RULES");
 const fg=c.palette.fg??(c.palette.mode==="dark"?"#F4F4F5":"#18181B"),bg=c.palette.bg??(c.palette.mode==="dark"?"#101114":"#FAFAF8"),minimumTextContrast=contrast(fg,bg);
 if(minimumTextContrast===null)issues.push("BASE_TEXT_CONTRAST_UNVERIFIABLE");else if(minimumTextContrast<4.5)issues.push("BASE_TEXT_CONTRAST_BELOW_WCAG_AA");
 const hasActionDispatch=/data-nu-action/.test(main)&&/onAction\(action,payload\)/.test(main)&&(!c.backend.entities.length||/onAction\("records\.put"/.test(main)),hasMountedDrawer=c.backend.entities.length?/<OperationsDrawer/.test(main)&&/onSave=/.test(main):!/<OperationsDrawer/.test(main),hasSemanticModules=(main.match(/className="nu-module/g)||[]).length>=3,hasEmptyStates=/data-nu-empty-state|className="nu-result"/.test(main),hasHardcodedDemoData=/1\.284|94,8%|\+12,4%|Produto \d/.test(main),hasLoadingAndErrorStates=/Salvando/.test(drawer)&&/role="alert"/.test(drawer)&&/catch\(err\)/.test(drawer),entityFieldsCovered=c.backend.entities.every(e=>e.fields.every(field=>{const key=field.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"")||"field";return drawer.includes('name="'+key+'"')}));
 if(!hasActionDispatch)issues.push("ACTION_DISPATCH_CONTRACT_MISSING");
 if(!hasMountedDrawer)issues.push("OPERATIONS_DRAWER_NOT_MOUNTED");
 if(!hasLoadingAndErrorStates)issues.push("LOADING_OR_ERROR_STATE_MISSING");
 if(!entityFieldsCovered)issues.push("CONTRACT_FIELDS_MISSING_FROM_FORM");
 if(!hasSemanticModules)issues.push("INSUFFICIENT_SEMANTIC_MODULES");
 if(!hasEmptyStates)issues.push("EMPTY_STATE_MISSING");
 if(hasHardcodedDemoData)issues.push("HARDCODED_DEMO_DATA_PRESENT");
 const checks=[shell.includes("nu-shell"),main.includes("nu-module-layout"),hasInteractiveDrawer||/<button|<input|<select/.test(main),hasPublicShowcase,mobileResponsiveRulesPresent,desktopResponsiveRulesPresent,hasActionDispatch,hasSemanticModules,minimumTextContrast!==null&&minimumTextContrast>=4.5,hasEmptyStates,!hasHardcodedDemoData,hasMountedDrawer,hasActionDispatch,hasLoadingAndErrorStates,entityFieldsCovered];
 return {ok:issues.length===0,score:Math.round(checks.filter(Boolean).length/checks.length*100),issues,metrics:{characterCount,hasBentoGrid,hasNativeSvgCharts,hasInteractiveDrawer,hasPublicShowcase,mobileResponsiveRulesPresent,desktopResponsiveRulesPresent,minimumTextContrast,hasEmptyStates,hasHardcodedDemoData,hasMountedDrawer,hasActionDispatch,hasLoadingAndErrorStates,entityFieldsCovered}};
}
