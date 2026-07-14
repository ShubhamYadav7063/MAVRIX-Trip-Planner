const fs = require('fs');
let code = fs.readFileSync('src/components/SocialMatching.tsx', 'utf8');

// Fix syntax errors introduced by my previous regex replace
code = code.replace(/if \(checked: boolean\)/g, 'if (checked)');
code = code.replace(/parseInt\(val: any\)/g, 'parseInt(val)');
code = code.replace(/handleViewGuideProfile\(guide: any\)/g, 'handleViewGuideProfile(guide)');
code = code.replace(/handleContactGuide\(guide: any\)/g, 'handleContactGuide(guide)');
code = code.replace(/handleViewOnMap\(guide: any\)/g, 'handleViewOnMap(guide)');
code = code.replace(/Math.round\(n: any\)/g, 'Math.round(n)');
code = code.replace(/Math.floor\(n: any\)/g, 'Math.floor(n)');
code = code.replace(/Math.ceil\(n: any\)/g, 'Math.ceil(n)');
code = code.replace(/Number\(val: any\)/g, 'Number(val)');
code = code.replace(/String\(val: any\)/g, 'String(val)');

fs.writeFileSync('src/components/SocialMatching.tsx', code);
console.log("Syntax fixed!");
