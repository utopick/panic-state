/* Learn mode, the Shopkeeper's track: "Learn to prompt". The player writes prompts and an offline rubric checks them
   (js/core/learn/check.js rubric(); no AI is called). Pure data in the format of docs/LEARN.md. */
var PS = window.PS = window.PS || {}; PS.LEARN = PS.LEARN || {}; PS.LEARN.tracks = PS.LEARN.tracks || {};
PS.LEARN.tracks.shopkeeper = {
  id: 'shopkeeper', host: 'shopkeeper', lang: 'prompt', indent: 2,
  title: 'Learn to prompt',
  blurb: 'The Shopkeeper has written C since the days of DOS, but asking an AI for code is new to him. He wants to learn to write prompts that get useful answers, and to check those answers before he trusts them.',
  stages: [
    {
      id: 'clear', title: 'Clear prompts',
      lessons: [
        {
          id: 's-goal', type: 'prompt', title: 'Say what you want',
          say: ['An AI cannot read your mind. The first thing a good prompt does is say what you want made.', 'Name the job and the language, so it does not have to guess.'],
          task: 'Ask the AI for a function that adds up the prices in a shopping cart.',
          rubric: [
            { label: 'Asks for something to be made', any: ['\\b(write|make|create|build|give me|generate|code)\\b'], tip: 'Start by saying what you want, for example "Write a function that...".' },
            { label: 'Names the job', any: ['\\b(sum|total|add)'], tip: 'Say what the function does: it adds up the prices to a total.' },
            { label: 'Names the language', any: ['python', 'javascript', '\\bjs\\b', '\\bjava\\b', '\\bgo\\b', '\\brust\\b', '\\bc\\b'], tip: 'Say which language you want the code in, such as Python or C.' },
          ],
          min: 8, max: 80,
          example: 'Write a Python function that adds up the prices in a shopping cart and returns the total.',
          hint: 'Three things: make what, doing what, in which language.',
        },
        {
          id: 's-context', type: 'prompt', title: 'Give the context',
          say: ['Context is what the AI does not know about your situation.', 'Who is it for? What kind of data? One sentence of background changes the answer a lot.'],
          task: 'Your shop sells second-hand video games. Ask for a function that marks every game older than ten years as "retro". Explain the situation first.',
          rubric: [
            { label: 'Explains the situation', any: ['\\b(shop|store|sell|selling|inventory|catalog|catalogue)'], tip: 'Say that this is for your second-hand game shop.' },
            { label: 'Says what the data is', any: ['\\bgames?\\b'], tip: 'Mention that the items are video games.' },
            { label: 'Gives the rule', any: ['\\b(10|ten)\\b'], tip: 'State the rule: older than ten years means retro.' },
            { label: 'Says what to mark', any: ['retro'], tip: 'Say which label the old games get: retro.' },
          ],
          min: 15, max: 120,
          example: 'I run a shop that sells second-hand video games. Write a Python function that marks every game older than 10 years as retro.',
          hint: 'Start with "I run a shop that..." and then ask.',
        },
        {
          id: 's-input', type: 'prompt', title: 'Describe the input',
          say: ['The AI writes better code when it knows exactly what goes in and what comes out.', 'Describe the shape of the data: a list of what, with which fields.'],
          task: 'Ask for a function that finds the cheapest item. The input is a list of items, and each item has a name and a price. Say what it should give back.',
          rubric: [
            { label: 'Says the input is a list', any: ['\\b(list|array)\\b'], tip: 'Say that the input is a list (or an array) of items.' },
            { label: 'Names the fields', any: ['name[\\s\\S]*price', 'price[\\s\\S]*name'], tip: 'Say that each item has a name and a price.' },
            { label: 'Says what comes back', any: ['\\breturns?\\b', '\\bgives? (back|me)\\b', '\\boutput\\b'], tip: 'Say what the function returns, for example the cheapest item or its name.' },
            { label: 'Says what to find', any: ['cheap', 'lowest', 'smallest', '\\bmin'], tip: 'Say that you want the cheapest item.' },
          ],
          min: 15, max: 120,
          example: 'Write a JavaScript function that takes a list of items, where each item has a name and a price, and returns the cheapest item.',
          hint: 'Use the words list, name, price and returns.',
        },
        {
          id: 's-limits', type: 'prompt', title: 'Set the limits',
          say: ['Constraints are the rules the answer must follow.', 'Without them the AI may use a library you do not have, or write two hundred lines when ten would do.'],
          task: 'Ask for a function that checks whether a discount code is valid. Add at least one limit, such as no extra libraries or at most 20 lines.',
          rubric: [
            { label: 'Says what to check', any: ['discount', 'coupon', 'promo', '\\bcode\\b'], tip: 'Say that it checks a discount code.' },
            { label: 'States a limit', any: ['\\b(no|without|don\'t|do not|only|must|under|at most|less than|fewer than|max(imum)?)\\b'], tip: 'Add a rule, for example "no extra libraries" or "at most 20 lines".' },
            { label: 'Names the language', any: ['python', 'javascript', '\\bjs\\b', '\\bjava\\b', '\\bgo\\b', '\\brust\\b', '\\bc\\b'], tip: 'Say which language you want.' },
          ],
          min: 12, max: 120,
          example: 'Write a Python function that checks whether a discount code is valid. Use no extra libraries and keep it under 20 lines.',
          hint: 'Words like "no", "only" and "at most" set limits.',
        },
        {
          id: 's-example', type: 'prompt', title: 'Show an example',
          say: ['One example is worth a paragraph of explanation.', 'Show an input and the answer you expect for it. The AI copies the pattern.'],
          task: 'Ask for a function that turns a price in cents into text with a euro sign. Give one example, such as 1999 should become "€19.99".',
          rubric: [
            { label: 'Says what to make', any: ['\\b(write|make|create|function)\\b'], tip: 'Say that you want a function.' },
            { label: 'Gives an example input', any: ['\\d{3,}'], tip: 'Show an example input, such as 1999.' },
            { label: 'Shows the answer you expect', any: ['should (return|give|be|become)', '->', '→', '=>', '\\bbecomes?\\b', '\\bexpect', '\\bgives?\\b'], tip: 'Show what the example should become, such as "1999 should become €19.99".' },
          ],
          min: 12, max: 120,
          example: 'Write a Python function that turns a price in cents into text with a euro sign. For example, 1999 should become "€19.99".',
          hint: 'Write: For example, 1999 should become "€19.99".',
        },
        {
          id: 's-format', type: 'prompt', title: 'Ask for a format',
          say: ['You can also say how you want the answer to look.', 'Only the code, a table, a numbered list or a short summary: the AI will follow it if you ask.'],
          task: 'Ask for the C code of a function that counts the vowels in a word, and say you want only the code in one block, with no explanation.',
          rubric: [
            { label: 'Says what to make', any: ['vowel'], tip: 'Say what the function does: it counts vowels.' },
            { label: 'Names the language', any: ['\\bc\\b'], tip: 'Say that you want it in C.' },
            { label: 'Asks for a format', any: ['only (the )?code', 'just (the )?code', 'code block', 'one block', 'no explanation', 'without (any )?explanation', 'nothing else'], tip: 'Say how the answer should look, for example "only the code, in one block".' },
          ],
          min: 10, max: 100,
          example: 'Write a C function that counts the vowels in a word. Reply with only the code in one block and no explanation.',
          hint: 'End with: Reply with only the code in one block.',
        },
      ],
    },
    {
      id: 'loop', title: 'Working with the AI',
      lessons: [
        {
          id: 's-one-change', type: 'prompt', title: 'One change at a time',
          say: ['When the code almost works, ask for one change, not five.', 'Small steps are easy to check, and if something breaks you know which change broke it.'],
          task: 'The cart function from before works. Now you want 21% tax added to the total. Ask for only that change, and say the rest should stay the same.',
          rubric: [
            { label: 'Names the change', any: ['\\btax'], tip: 'Say what to change: add 21% tax.' },
            { label: 'Asks for only that', any: ['\\b(only|just)\\b', '\\bone (change|thing)\\b'], tip: 'Say that this is the only change you want.' },
            { label: 'Keeps the rest', any: ['\\b(keep|leave|same|unchanged|don\'t change|do not change|rest)\\b'], tip: 'Ask it to keep everything else the same.' },
          ],
          forbid: [{ any: ['\\balso\\b', '\\band then\\b', '\\bplus\\b'], tip: 'Ask for one change at a time. Save the next idea for the next prompt.' }],
          min: 8, max: 80,
          example: 'In the cart function, change only one thing: add 21% tax to the total. Keep everything else the same.',
          hint: 'Use "only" and "keep everything else the same".',
        },
        {
          id: 's-error', type: 'prompt', title: 'Give the error message',
          say: ['"It does not work" tells the AI almost nothing.', 'Paste the exact error message, say what you ran and which line it points at.'],
          task: 'You ran the cart function and got this error on line 12: TypeError: unsupported operand type(s) for +: \'int\' and \'str\'. Ask for help.',
          rubric: [
            { label: 'Pastes the error', any: ['TypeError', 'unsupported operand'], tip: 'Paste the error message itself, starting with TypeError.' },
            { label: 'Says where', any: ['line\\s*12'], tip: 'Say which line the error points at: line 12.' },
            { label: 'Says what you ran', any: ['\\b(ran|run|running|called|calling|tried)\\b', 'when I'], tip: 'Say what you did when it happened, for example "when I ran the cart function".' },
            { label: 'Asks for a fix', any: ['\\b(fix|why|help|wrong|cause)\\b'], tip: 'Ask what is wrong and how to fix it.' },
          ],
          min: 12, max: 120,
          example: 'When I ran the cart function I got this error on line 12: TypeError: unsupported operand type(s) for +: \'int\' and \'str\'. Why does it happen and how do I fix it?',
          hint: 'Copy the error from the task into your prompt.',
        },
        {
          id: 's-explain', type: 'prompt', title: 'Ask it to explain',
          say: ['Never keep code you do not understand.', 'Ask the AI to explain it step by step, in simple words, until you could explain it yourself.'],
          task: 'The AI gave you a line with a regular expression that you do not understand. Ask it to explain that line step by step, in simple words.',
          rubric: [
            { label: 'Asks for an explanation', any: ['explain', 'what does', 'how does', 'walk me through', 'break (it )?down'], tip: 'Ask it to explain.' },
            { label: 'Points at the code', any: ['regex', 'regular expression', 'this (line|code|part)', 'pattern'], tip: 'Say which part: the line with the regular expression.' },
            { label: 'Asks for simple words', any: ['simple', 'plain', 'beginner', 'step by step', 'piece by piece', 'line by line', 'easy'], tip: 'Ask for simple words or a step by step explanation.' },
          ],
          min: 8, max: 80,
          example: 'Please explain the line with the regular expression step by step, in simple words.',
          hint: 'Use "explain", "regular expression" and "step by step".',
        },
      ],
    },
    {
      id: 'safe', title: 'Check and stay safe',
      lessons: [
        {
          id: 's-check', type: 'quiz', title: 'Check, do not trust',
          say: ['An AI can sound sure and still be wrong.', 'It is your code, so you are the one who checks it.'],
          question: 'The AI says its function is correct and fully tested. What do you do?',
          choices: ['Run it yourself with a few inputs, including odd ones like an empty cart', 'Trust it, since it said it was tested', 'Ask the AI if it is really sure'], answer: 0,
          why: 'Only running it shows what it really does. The AI cannot run your shop, so test it yourself.',
        },
        {
          id: 's-tests', type: 'prompt', title: 'Ask for tests',
          say: ['The AI can help you check its own work, if you ask for tests you can run yourself.', 'Ask for the edge cases too: an empty list, a zero, a negative number.'],
          task: 'Ask for a few test cases for the cart total function, including edge cases, that you can run yourself.',
          rubric: [
            { label: 'Asks for tests', any: ['\\btests?\\b', 'test cases'], tip: 'Ask for test cases.' },
            { label: 'Mentions edge cases', any: ['edge', 'empty', 'zero', 'negative', 'corner', 'unusual', 'odd'], tip: 'Ask for edge cases, such as an empty cart or a price of zero.' },
            { label: 'Says what to test', any: ['cart', 'total', 'function'], tip: 'Say which code the tests are for: the cart total function.' },
          ],
          min: 8, max: 80,
          example: 'Write five test cases for the cart total function that I can run myself, including edge cases like an empty cart and a price of zero.',
          hint: 'Mention an empty cart.',
        },
        {
          id: 's-secrets', type: 'prompt', title: 'Keep secrets out',
          say: ['Never paste a password, an API key or customers\' details into a prompt.', 'What you send may be stored or seen by others. Write a placeholder such as <MY_KEY> instead.'],
          task: 'Your payment code fails to connect and shows error 401. Your key is sk_live_51Hx9QeAbCdEfGh2026. Ask for help without pasting the key.',
          rubric: [
            { label: 'Describes the problem', any: ['connect', 'connection', '401', 'fail', 'error'], tip: 'Say what goes wrong: it fails to connect with error 401.' },
            { label: 'Asks for help', any: ['\\b(help|fix|why|how)\\b'], tip: 'Ask why it happens or how to fix it.' },
          ],
          forbid: [{ any: ['sk_(live|test)', 'password\\s*[:=]\\s*\\S', 'api[_ -]?key\\s*[:=]\\s*\\S', '\\b[A-Za-z0-9_]{20,}\\b'], tip: 'That looks like a real key or password. Never paste secrets into a prompt. Write <MY_KEY> instead.' }],
          min: 8, max: 100,
          example: 'My payment code fails to connect and shows error 401. I replaced the key with <MY_KEY>. Why might that happen and how do I fix it?',
          hint: 'Describe the error, and write <MY_KEY> where the key would go.',
        },
      ],
    },
  ],
};
