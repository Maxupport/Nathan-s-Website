export const SHARE_ORIGIN='https://www.maxupport.space';
export const declarations={
 general:{title:'現在的生活是你想要的嗎？',line:'給自己三分鐘，看看生活裡的滿足與期待。'},
 career:{title:'下一步，我想走得更像自己。',line:'先把工作的消耗與期待，慢慢說清楚。'},
 finance:{title:'我想讓生活，多一點踏實的餘裕。',line:'從自己的需要，整理資源與期待。'},
 health:{title:'這一次，也把休息留給自己。',line:'聽聽最近的精神、休息與身體感受。'},
 family:{title:'我想要的支持，也值得被聽見。',line:'從相處與理解，看看自己需要什麼。'},
 intimacy:{title:'我想找回，舒服相處的距離。',line:'連結、空間與真實感受，都可以慢慢談。'},
 self:{title:'留一點時間，過自己願意的生活。',line:'把自己的選擇與期待，也排進日常。'},
};
export function shareInfo(topic='general') {
 if(!Object.hasOwn(declarations,topic))throw new Error('Unknown share topic');
 const url=`${SHARE_ORIGIN}/life-check/share/${topic}?utm_source=community&utm_medium=share&utm_campaign=life_check`;
 return {...declarations[topic],url,image:`${SHARE_ORIGIN}/life-check-social/${topic}.png?v=20261203-name`,facebook:`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`};
}
