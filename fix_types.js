const fs = require('fs');
let code = fs.readFileSync('src/components/SocialMatching.tsx', 'utf8');

// Fix record types
code = code.replace('const newScores = {};', 'const newScores: Record<string, any> = {};');
code = code.replace('const [companionScores, setCompanionScores] = useState({});', 'const [companionScores, setCompanionScores] = useState<Record<string, any>>({});');

// Fix userA, userB
code = code.replace('const getGeminiCompatibility = (userA, userB) => {', 'const getGeminiCompatibility = (userA: any, userB: any) => {');

// Fix various implicit any in arrow functions
code = code.replace(/prev =>/g, '(prev: any) =>');
code = code.replace(/member =>/g, '(member: any) =>');
code = code.replace(/\(member\)/g, '(member: any)');
code = code.replace(/interest =>/g, '(interest: any) =>');
code = code.replace(/\(interest, idx\)/g, '(interest: any, idx: number)');
code = code.replace(/\(interest, index\)/g, '(interest: any, index: number)');
code = code.replace(/\(specialty, idx\)/g, '(specialty: any, idx: number)');
code = code.replace(/\(language, idx\)/g, '(language: any, idx: number)');
code = code.replace(/\(rationale, index\)/g, '(rationale: any, index: number)');
code = code.replace(/\(value\)/g, '(value: any)');
code = code.replace(/\(checked\)/g, '(checked: boolean)');
code = code.replace(/\(e\)/g, '(e: any)');
code = code.replace(/\(val\)/g, '(val: any)');
code = code.replace(/\(guide\)/g, '(guide: any)');
code = code.replace(/\(n\)/g, '(n: any)');
code = code.replace(/\(i\)/g, '(i: any)');
code = code.replace(/\{ companion, onClose \}/g, '{ companion, onClose }: { companion: any, onClose: any }');

// Handle double replacements for ChatInterface if already replaced
code = code.replace(/\{ companion, onClose \}: \{ companion: any, onClose: any \}: \{ companion: any, onClose: any \}/g, '{ companion, onClose }: { companion: any, onClose: any }');

// Handle (prev: any: any) etc just in case
code = code.replace(/\(prev: any: any\)/g, '(prev: any)');

fs.writeFileSync('src/components/SocialMatching.tsx', code);
console.log("Types fixed!");
