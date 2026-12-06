/* Learn mode, the JavaScript track. Only a sample for now: stage 1 with its skip test and one lesson of each type.
   Pure data in the format of docs/LEARN.md; the four stages are named in js/core/learn/check.js STAGES. */
var PS = window.PS = window.PS || {}; PS.LEARN = PS.LEARN || {}; PS.LEARN.tracks = PS.LEARN.tracks || {};
PS.LEARN.tracks.javascript = {
  id: 'javascript', host: 'iris', lang: 'javascript', indent: 2,
  title: 'JavaScript with Iris',
  blurb: 'Iris ships JavaScript at the startup every day. You start with single functions, then build a small program, then a game, then something bigger.',
  stages: [
    {
      id: 'functions', title: 'Functions',
      skip: {
        pass: 2,
        lessons: [
          { id: 'js-skip-return', type: 'quiz', title: 'Quick check', say: 'Answer three questions to skip this stage.',
            question: 'What does a function return when it has no return statement?', choices: ['undefined', '0', 'null', 'an empty string'], answer: 0 },
          { id: 'js-skip-def', type: 'gap', title: 'Quick check', say: 'Fill the blank.',
            code: ['[___] square(n) {', '  return n * n;', '}'], answers: [['function']] },
          { id: 'js-skip-arrow', type: 'quiz', title: 'Quick check', say: 'One more.',
            code: ['const twice = (s) => s + s;', 'console.log(twice("ha"));'],
            question: 'What does this print?', choices: ['haha', 'ha', 'undefined', 'an error'], answer: 0 },
        ],
      },
      lessons: [
        {
          id: 'js-greet', type: 'type', title: 'Your first function',
          say: ['A function starts with the word function, its name and the values it takes in brackets.', 'Its lines sit between curly brackets, indented by two spaces.'],
          code: ['function greet(name) {', '  return "Hi, " + name;', '}'],
          hint: 'Press Tab at the start of the second line.',
        },
        {
          id: 'js-area', type: 'gap', title: 'Giving a value back',
          say: ['A function hands its answer back with return.', 'Without return it gives back undefined.'],
          task: 'Fill the blank so area gives back the width times the height.',
          code: ['function area(w, h) {', '  [___] w * h;', '}'],
          answers: [['return']],
          hint: 'It is the word that gives a value back.',
        },
        {
          id: 'js-double', type: 'quiz', title: 'Reading a call',
          say: ['Calling a function runs its lines with the values you pass in.', 'The call is then replaced by what the function returns.'],
          code: ['function double(n) {', '  return n * 2;', '}', 'console.log(double(5));'],
          question: 'What does this print?', choices: ['10', '25', 'n * 2', '5'], answer: 0,
          why: 'double(5) returns 5 * 2, which is 10, and console.log shows it.',
        },
        {
          id: 'js-add', type: 'free', title: 'Write it yourself',
          say: ['Now write a whole function on your own.', 'The checker calls it with a few values and compares what it returns.'],
          task: 'Write a function add(a, b) that returns the sum of a and b.',
          code: ['function add(a, b) {', '  ', '}'],
          tests: [{ name: 'add(2, 3) is 5', call: 'add(2, 3)', want: 5 }, { name: 'add(-1, 1) is 0', call: 'add(-1, 1)', want: 0 }],
          solution: ['function add(a, b) {', '  return a + b;', '}'],
          hint: 'return a + b;',
        },
      ],
    },
  ],
};
