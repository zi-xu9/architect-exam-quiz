'use strict';

const questions = window.QUESTIONS;
const app = document.querySelector('#app');
const letters = ['A', 'B', 'C', 'D'];
const total = questions.length;
const storageKey = 'architect-practice-113-114-v1';
const isChoice = value => letters.includes(value);
const isCorrect = (question, answer) => question.answers.includes(answer);

function newAttempt() {
  return { index: 0, answers: Array(total).fill(null), finished: false };
}

function restore() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey));
    if (!saved || !Array.isArray(saved.answers) || saved.answers.length !== total) return newAttempt();
    const answers = saved.answers.map(value => isChoice(value) ? value : null);
    const index = Number.isInteger(saved.index) && saved.index >= 0 && saved.index < total ? saved.index : 0;
    return { index, answers, finished: saved.finished === true && answers.every(isChoice) };
  } catch {
    return newAttempt();
  }
}

let attempt = restore();
let navOpen = false;
let filter = 'wrong';
let reviewIndex = null;

function save() {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(attempt));
  } catch {
    // Storage may be unavailable in a private window. The current attempt remains in memory.
  }
}

function elem(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(text, action, className = 'button') {
  const element = elem('button', className, text);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function link(text, url) {
  const element = elem('a', '', text);
  element.href = url;
  element.target = '_blank';
  element.rel = 'noopener';
  return element;
}

function go(index) {
  attempt.index = index;
  save();
  render(true);
}

function numberGrid(indices, active, label, onSelect, answers = []) {
  const grid = elem('div', 'navigator');
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', label);
  for (const index of indices) {
    const answered = Boolean(answers[index]);
    const item = button(index + 1, () => onSelect(index), answered ? 'number done' : 'number');
    item.setAttribute('aria-label', '第 ' + (index + 1) + ' 題' + (answered ? '，已作答' : ''));
    if (index === active) item.setAttribute('aria-current', 'true');
    grid.append(item);
  }
  return grid;
}

function renderProgress() {
  const sidebar = elem('aside', 'card sidebar');
  const count = attempt.answers.filter(isChoice).length;
  const numbers = elem('div', 'progress-numbers');
  const label = elem('span', '', '已作答');
  label.id = 'progress-label';
  const counter = elem('strong', '', count + ' / ' + total);
  counter.id = 'progress-count';
  numbers.append(label, counter);
  const progress = elem('progress');
  progress.id = 'progress-bar';
  progress.value = count;
  progress.max = total;
  progress.setAttribute('aria-labelledby', label.id);
  const navigation = elem('details', 'nav');
  navigation.open = navOpen;
  navigation.addEventListener('toggle', () => { navOpen = navigation.open; });
  navigation.append(elem('summary', '', '題號導覽'),
    numberGrid(questions.map((_, index) => index), attempt.index, '選擇題號', go, attempt.answers));
  sidebar.append(elem('h2', '', '作答進度'), numbers, progress, navigation,
    elem('p', 'help', '每題單選，可回到前題修改。完成 80 題後可交卷。'));
  return sidebar;
}

function questionCard(index, review = false) {
  const question = questions[index];
  const picked = attempt.answers[index];
  const card = elem('section', 'card question');
  card.setAttribute('aria-labelledby', 'question-title');
  const meta = elem('div', 'meta');
  meta.append(elem('span', 'tag', question.subject),
    elem('span', '', question.year + ' 年 · 原題第 ' + question.number + ' 題'),
    elem('span', '', '測驗第 ' + (index + 1) + ' / ' + total + ' 題'));
  if (review) {
    const correct = isCorrect(question, picked);
    meta.append(elem('span', 'summary-status ' + (correct ? 'correct' : 'wrong'), correct ? '答對' : '答錯'));
  }
  const title = elem('h2', 'prompt', question.prompt);
  title.id = 'question-title';
  title.tabIndex = -1;
  card.append(meta, title);
  if (question.figure) {
    const figure = elem('figure');
    const img = elem('img');
    img.src = './' + question.figure;
    img.alt = question.alt;
    figure.append(img);
    card.append(figure);
  }
  const options = elem(review ? 'div' : 'fieldset');
  if (review) options.className = 'review-options';
  else options.append(elem('legend', 'sr-only', '選擇一個答案'));
  question.options.forEach((text, optionIndex) => {
    const letter = letters[optionIndex];
    const correct = question.answers.includes(letter);
    const chosen = letter === picked;
    const option = elem(review ? 'div' : 'label', 'option');
    if (review) {
      if (correct) option.classList.add('is-correct');
      else if (chosen) option.classList.add('is-wrong');
    } else {
      const input = elem('input', 'sr-only');
      input.type = 'radio';
      input.name = 'answer';
      input.value = letter;
      input.checked = chosen;
      input.addEventListener('change', () => choose(index, letter));
      option.append(input);
    }
    option.append(elem('span', 'choice-letter', letter), elem('span', '', text));
    if (review && (chosen || correct)) {
      const status = chosen && correct ? '作答正確' : (correct ? '正確答案' : '你的答案');
      option.append(elem('span', 'label-status', status));
    }
    options.append(option);
  });
  card.append(options);
  if (review) {
    const explanation = elem('section', 'explanation');
    const title = elem('h3', '', '逐題解析');
    const answerText = elem('p', 'answer-key', (question.corrected ? '更正後採計答案 ' : '正確答案 ') + question.answers.join(' 或 '));
    const sources = elem('div', 'sources');
    sources.append(link('考選部原題', question.source),
      link(question.corrected ? '考選部更正答案' : '考選部標準答案', question.answerSource));
    if (question.reference) sources.append(link('參考法規', question.reference));
    explanation.append(title, answerText, elem('p', '', question.explanation), sources);
    card.append(explanation);
  }
  return card;
}

function nextAction() {
  const missing = attempt.answers.findIndex(value => !isChoice(value));
  if (missing >= 0) {
    go(attempt.index < total - 1 ? attempt.index + 1 : missing);
    return;
  }
  attempt.finished = true;
  filter = 'wrong';
  reviewIndex = null;
  save();
  render(true);
}

function syncNext() {
  const next = document.getElementById('next-button');
  const last = attempt.index === total - 1;
  const complete = attempt.answers.every(isChoice);
  next.textContent = complete ? '交卷並查看成績' : (last ? '前往未答題' : '下一題');
}

function choose(index, letter) {
  if (attempt.finished || index !== attempt.index || !isChoice(letter)) return;
  attempt.answers[index] = letter;
  save();
  const count = attempt.answers.filter(isChoice).length;
  document.getElementById('progress-count').textContent = count + ' / ' + total;
  document.getElementById('progress-bar').value = count;
  const current = app.querySelector('.navigator [aria-current="true"]');
  current.classList.add('done');
  current.setAttribute('aria-label', '第 ' + (index + 1) + ' 題，已作答');
  syncNext();
}

function renderQuiz() {
  const layout = elem('div', 'layout quiz');
  const card = questionCard(attempt.index);
  const actions = elem('div', 'actions');
  const previous = button('上一題', () => go(attempt.index - 1));
  previous.disabled = attempt.index === 0;
  const next = button('下一題', nextAction, 'button primary');
  next.id = 'next-button';
  actions.append(previous, next);
  card.append(actions);
  layout.append(card, renderProgress());
  app.append(layout);
  syncNext();
}

function restart() {
  if (!window.confirm('開始新的一回合？本次作答與成績將清除。')) return;
  attempt = newAttempt();
  reviewIndex = null;
  navOpen = false;
  save();
  render(true);
}

function renderResults() {
  const lists = { wrong: [], correct: [] };
  questions.forEach((question, index) => {
    lists[isCorrect(question, attempt.answers[index]) ? 'correct' : 'wrong'].push(index);
  });
  const correct = lists.correct.length;
  const score = elem('section', 'card score');
  const scoreText = elem('div');
  const heading = elem('h2', '', '測驗成績');
  heading.id = 'score-title';
  heading.tabIndex = -1;
  scoreText.append(heading, elem('p', '', '答對 ' + correct + ' 題 · 答錯 ' + lists.wrong.length + ' 題'));
  const points = elem('div', 'score-value', new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 }).format(correct / total * 100));
  points.append(elem('small', '', '/ 100 分'));
  score.append(scoreText, points, button('重新測驗', restart));

  const layout = elem('div', 'layout review');
  const sidebar = elem('aside', 'card sidebar');
  const filters = elem('div', 'filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', '依答題結果分類');
  for (const [value, name] of [['wrong', '錯題'], ['correct', '正確題目']]) {
    const control = button(name + ' ' + lists[value].length, () => {
      filter = value;
      reviewIndex = null;
      render();
      app.querySelector('.filters [aria-pressed="true"]').focus();
    });
    control.setAttribute('aria-pressed', String(value === filter));
    filters.append(control);
  }
  sidebar.append(elem('h2', '', '作答回顧'), filters);
  const visible = lists[filter];
  if (!visible.includes(reviewIndex)) reviewIndex = visible[0] ?? null;
  if (reviewIndex === null) {
    layout.append(elem('p', 'card empty', filter === 'wrong' ? '本次沒有錯題。切換到「正確題目」查看解析。' : '本次沒有答對的題目。切換到「錯題」查看解析。'));
  } else {
    sidebar.append(numberGrid(visible, reviewIndex, '選擇要回顧的題目', index => {
      reviewIndex = index;
      render(true);
    }));
    const card = questionCard(reviewIndex, true);
    const position = visible.indexOf(reviewIndex);
    const actions = elem('div', 'actions');
    const previous = button('上一則解析', () => { reviewIndex = visible[position - 1]; render(true); });
    const next = button('下一則解析', () => { reviewIndex = visible[position + 1]; render(true); }, 'button primary');
    previous.disabled = position === 0;
    next.disabled = position === visible.length - 1;
    actions.append(previous, next);
    card.append(actions);
    layout.append(card);
  }
  layout.append(sidebar);
  app.append(score, layout);
}

function render(focus = false) {
  const hadResults = Boolean(document.getElementById('score-title'));
  app.replaceChildren();
  if (attempt.finished) renderResults();
  else renderQuiz();
  if (focus) {
    const selector = attempt.finished && !hadResults ? '#score-title' : '#question-title';
    document.querySelector(selector)?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

render();

