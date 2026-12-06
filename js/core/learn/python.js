/* Learn mode, the Python track. Only a sample for now: stage 1 with its skip test and one lesson of each type.
   Pure data in the format of docs/LEARN.md; the four stages are named in js/core/learn/check.js STAGES. */
var PS = window.PS = window.PS || {}; PS.LEARN = PS.LEARN || {}; PS.LEARN.tracks = PS.LEARN.tracks || {};
PS.LEARN.tracks.python = {
  id: 'python', host: 'vale', lang: 'python', indent: 4,
  title: 'Python with Dr. Vale',
  blurb: 'Dr. Vale teaches Python at the Academy. You start with single functions, then build a small program, then a game, then something bigger.',
  stages: [
    {
      id: 'functions', title: 'Functions',
      skip: {
        pass: 2,
        lessons: [
          { id: 'py-skip-return', type: 'quiz', title: 'Quick check', say: 'Answer three questions to skip this stage.',
            question: 'What does return do in a Python function?', choices: ['Gives a value back to the caller', 'Prints a value', 'Restarts the function'], answer: 0 },
          { id: 'py-skip-def', type: 'gap', title: 'Quick check', say: 'Fill the blank.',
            code: ['[___] square(n):', '    return n * n'], answers: [['def']] },
          { id: 'py-skip-call', type: 'quiz', title: 'Quick check', say: 'One more.',
            code: ['def twice(s):', '    return s + s', '', 'print(twice("ha"))'],
            question: 'What does this print?', choices: ['haha', 'ha', 'ha ha', 'an error'], answer: 0 },
        ],
      },
      lessons: [
        {
          id: 'py-greet', type: 'type', title: 'Your first function',
          say: ['A function starts with def, its name and the values it takes in brackets, then a colon.', 'The lines inside are indented by four spaces. Press Tab to cross them.'],
          code: ['def greet(name):', '    return "Hi, " + name'],
          hint: 'Press Tab at the start of the second line.',
        },
        {
          id: 'py-area', type: 'gap', title: 'Giving a value back',
          say: ['A function hands its answer back with return.', 'Without return it gives back None, which is Python for nothing.'],
          task: 'Fill the blank so area gives back the width times the height.',
          code: ['def area(w, h):', '    [___] w * h'],
          answers: [['return']],
          hint: 'It is the word that gives a value back.',
        },
        {
          id: 'py-double', type: 'quiz', title: 'Reading a call',
          say: ['Calling a function runs its lines with the values you pass in.', 'The call is then replaced by what the function returns.'],
          code: ['def double(n):', '    return n * 2', '', 'print(double(5))'],
          question: 'What does this print?', choices: ['10', '25', 'n * 2', '5'], answer: 0,
          why: 'double(5) returns 5 * 2, which is 10, and print shows it.',
        },
        {
          id: 'py-add', type: 'free', title: 'Write it yourself',
          say: ['Now write a whole function on your own.', 'The checker calls it with a few values and compares what it returns.'],
          task: 'Write a function add(a, b) that returns the sum of a and b.',
          code: ['def add(a, b):', '    '],
          tests: [{ name: 'add(2, 3) is 5', call: 'add(2, 3)', want: 5 }, { name: 'add(-1, 1) is 0', call: 'add(-1, 1)', want: 0 }],
          solution: ['def add(a, b):', '    return a + b'],
          hint: 'return a + b',
        },
      ],
    },
  ],
};
