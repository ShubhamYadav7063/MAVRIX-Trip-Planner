const fs = require('fs');
let code = fs.readFileSync('src/components/SocialMatching.tsx', 'utf8');

code = code.replace(/function getGeminiCompatibility\(userA, userB\) \{/g, 'function getGeminiCompatibility(userA: any, userB: any) {');
code = code.replace(/userA.interests.filter\(interest =>/g, 'userA.interests.filter((interest: any) =>');
code = code.replace(/interest =>/g, '(interest: any) =>');
code = code.replace(/ i =>/g, ' (i: any) =>');
code = code.replace(/const GroupChatInterface = \(\{ onClose \}\) =>/g, 'const GroupChatInterface = ({ onClose }: { onClose: any }) =>');
code = code.replace(/ n =>/g, ' (n: any) =>');
code = code.replace(/lang =>/g, '(lang: any) =>');
code = code.replace(/dest =>/g, '(dest: any) =>');
code = code.replace(/item =>/g, '(item: any) =>');
code = code.replace(/\(i\)/g, '(i: any)');
code = code.replace(/\(n\)/g, '(n: any)');
code = code.replace(/prev\.filter\(i =>/g, 'prev.filter((i: any) =>');

fs.writeFileSync('src/components/SocialMatching.tsx', code);
console.log("Types 2 fixed!");
