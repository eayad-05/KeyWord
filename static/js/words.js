// words.js: the words people type, and how passages are picked.
// Owner: El-Austin (typing test)
//
// Everyday English words only: lowercase, no punctuation, mostly short.
// That keeps the test friendly for beginners. Every letter a-z appears in
// several words so a practice round can be built for any key.

export const WORDS = [
  // short everyday words
  'the', 'and', 'you', 'that', 'was', 'for', 'are', 'with', 'his', 'they',
  'one', 'have', 'this', 'from', 'had', 'not', 'but', 'what', 'all', 'were',
  'when', 'your', 'can', 'said', 'there', 'use', 'each', 'which', 'she', 'how',
  'their', 'will', 'other', 'about', 'out', 'many', 'then', 'them', 'these', 'some',
  'her', 'would', 'make', 'like', 'him', 'into', 'time', 'has', 'look', 'two',
  'more', 'write', 'see', 'number', 'way', 'could', 'people', 'than', 'first', 'water',
  'been', 'call', 'who', 'now', 'find', 'long', 'down', 'day', 'did', 'get',
  'come', 'made', 'may', 'part', 'over', 'new', 'sound', 'take', 'only', 'little',
  'work', 'know', 'place', 'year', 'live', 'back', 'give', 'most', 'very', 'after',
  'thing', 'our', 'just', 'name', 'good', 'sentence', 'man', 'think', 'say', 'great',
  'where', 'help', 'through', 'much', 'before', 'line', 'right', 'too', 'mean', 'old',
  'any', 'same', 'tell', 'boy', 'follow', 'came', 'want', 'show', 'also', 'around',
  'form', 'three', 'small', 'set', 'put', 'end', 'does', 'another', 'well', 'large',
  'must', 'big', 'even', 'such', 'because', 'turn', 'here', 'why', 'ask', 'went',
  'men', 'read', 'need', 'land', 'different', 'home', 'move', 'try', 'kind', 'hand',
  'picture', 'again', 'change', 'off', 'play', 'spell', 'air', 'away', 'animal', 'house',
  'point', 'page', 'letter', 'mother', 'answer', 'found', 'study', 'still', 'learn', 'should',
  'world', 'high', 'every', 'near', 'add', 'food', 'between', 'own', 'below', 'country',
  'plant', 'last', 'school', 'father', 'keep', 'tree', 'never', 'start', 'city', 'earth',
  'eye', 'light', 'thought', 'head', 'under', 'story', 'saw', 'left', 'few', 'while',
  'along', 'might', 'close', 'something', 'seem', 'next', 'hard', 'open', 'example', 'begin',
  'life', 'always', 'those', 'both', 'paper', 'together', 'got', 'group', 'often', 'run',
  // words that make sure every letter gets practice
  'quick', 'quite', 'quiet', 'question', 'queen', 'quiz', 'equal', 'square',
  'box', 'fix', 'mix', 'six', 'text', 'extra', 'exact', 'relax', 'fox',
  'zero', 'zone', 'size', 'prize', 'lazy', 'crazy', 'zoo', 'puzzle', 'freeze',
  'job', 'joy', 'jump', 'enjoy', 'major', 'object', 'project', 'judge', 'juice',
  'voice', 'value', 'visit', 'travel', 'five', 'seven', 'river', 'love', 'vote',
  'key', 'kick', 'black', 'speak', 'walk', 'talk', 'book', 'week',
  'yellow', 'young', 'yes', 'yet', 'happy', 'easy', 'money', 'early',
  'win', 'wide', 'wild', 'warm', 'wish', 'word', 'keyboard', 'type', 'typing',
];

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Pick `count` random words, never the same word twice in a row.
export function makePassage(count, pool = WORDS) {
  const words = [];
  while (words.length < count) {
    const word = pickRandom(pool);
    if (pool.length > 1 && word === words[words.length - 1]) continue;
    words.push(word);
  }
  return words;
}

// Words for a practice round on one key.
// Letters: every word contains that letter. Space bar: short words, so the
// round has lots of spaces.
export function makePracticePassage(key, count) {
  const pool = key === 'space'
    ? WORDS.filter((word) => word.length <= 4)
    : WORDS.filter((word) => word.includes(key));
  return makePassage(count, pool.length ? pool : WORDS);
}
