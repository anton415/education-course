(function () {
  "use strict";

  const completionButton = document.querySelector("[data-gated-completion]");
  if (!completionButton) return;

  const lessonId = completionButton.dataset.completeLesson;
  const activitiesKey = "education-course-activities-v1";
  const draftsKey = "education-course-drafts-v1";
  const reflectionsKey = "education-course-reflections-v1";
  const activityElements = Array.from(document.querySelectorAll("[data-activity-id]"));
  const requiredIds = Array.from(new Set(activityElements.map(function (element) {
    return element.dataset.activityId;
  })));

  function readJson(key, fallback) {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(key) || "null");
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch (_error) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_error) {
      // The lesson remains usable when browser storage is unavailable.
    }
  }

  const activityStore = readJson(activitiesKey, {});
  const completedActivities = new Set(
    Array.isArray(activityStore[lessonId]) ? activityStore[lessonId] : []
  );

  function saveActivities() {
    activityStore[lessonId] = Array.from(completedActivities);
    writeJson(activitiesKey, activityStore);
  }

  function setFeedback(container, type, message) {
    const feedback = container.querySelector("[data-feedback]");
    if (!feedback) return;

    feedback.classList.remove("is-success", "is-error", "is-info");
    feedback.classList.add("is-" + type);
    feedback.textContent = message;
  }

  function setActivityComplete(container, message) {
    const activityId = container.dataset.activityId;
    if (!activityId) return;

    completedActivities.add(activityId);
    container.dataset.state = "complete";
    container.classList.add("is-complete");
    const state = container.querySelector("[data-activity-state]");
    if (state) state.textContent = "Готово ✓";
    if (message) setFeedback(container, "success", message);
    saveActivities();
    syncGate();
  }

  function syncActivityCards() {
    activityElements.forEach(function (element) {
      const complete = completedActivities.has(element.dataset.activityId);
      element.classList.toggle("is-complete", complete);
      element.dataset.state = complete ? "complete" : "idle";
      const state = element.querySelector("[data-activity-state]");
      if (state) state.textContent = complete ? "Готово ✓" : "Нужно выполнить";
    });
  }

  function syncCompletionPanel() {
    const panel = document.querySelector("[data-completion-panel]");
    if (!panel) return;
    panel.hidden = completionButton.getAttribute("aria-pressed") !== "true";
  }

  function syncGate() {
    const completedCount = requiredIds.filter(function (id) {
      return completedActivities.has(id);
    }).length;
    const total = requiredIds.length;
    const percent = total ? Math.round((completedCount / total) * 100) : 0;
    const lessonAlreadyComplete = completionButton.getAttribute("aria-pressed") === "true";
    const ready = total > 0 && completedCount === total;

    document.querySelectorAll("[data-activity-progress]").forEach(function (element) {
      element.textContent = completedCount + " из " + total;
    });
    document.querySelectorAll("[data-activity-progress-fill]").forEach(function (element) {
      element.style.width = percent + "%";
    });
    document.querySelectorAll("[data-activity-progress-bar]").forEach(function (element) {
      element.setAttribute("aria-valuemax", String(total));
      element.setAttribute("aria-valuenow", String(completedCount));
    });

    const note = document.querySelector("[data-completion-note]");
    if (note) {
      note.textContent = ready
        ? "Все " + total + " обязательных заданий выполнены. Можно завершить урок."
        : "Выполнено " + completedCount + " из " + total + ". Рефлексия необязательна.";
    }

    completionButton.disabled = !ready && !lessonAlreadyComplete;
    syncCompletionPanel();
  }

  function setUpOrderingExercises() {
    document.querySelectorAll("[data-ordering-exercise]").forEach(function (form) {
      const list = form.querySelector("[data-ordering-list]");

      function syncMoveButtons() {
        const items = Array.from(list.children);
        items.forEach(function (item, index) {
          item.querySelector('[data-move="up"]').disabled = index === 0;
          item.querySelector('[data-move="down"]').disabled = index === items.length - 1;
        });
      }

      list.addEventListener("click", function (event) {
        const button = event.target.closest("[data-move]");
        if (!button) return;
        const item = button.closest("li");

        if (button.dataset.move === "up" && item.previousElementSibling) {
          list.insertBefore(item, item.previousElementSibling);
        }
        if (button.dataset.move === "down" && item.nextElementSibling) {
          list.insertBefore(item.nextElementSibling, item);
        }
        syncMoveButtons();
        button.focus();
      });

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        const currentOrder = Array.from(list.children).map(function (item) {
          return item.dataset.orderId;
        }).join(",");

        if (currentOrder === form.dataset.correctOrder) {
          setActivityComplete(form, "Верно. Сначала нужны исходные данные, затем вычисление и только потом результат.");
        } else {
          setFeedback(form, "error", "Порядок пока неточный. Подумай, можно ли вычитать до того, как известны цена и скидка.");
        }
      });

      syncMoveButtons();
    });
  }

  function setUpChoiceExercises() {
    document.querySelectorAll("[data-choice-exercise]").forEach(function (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        const selected = Array.from(form.querySelectorAll("input:checked"))
          .map(function (input) { return input.value; })
          .sort();
        const correct = form.dataset.correct.split(",").sort();

        if (!selected.length) {
          setFeedback(form, "error", "Сначала выбери ответ.");
          return;
        }

        const matches = selected.length === correct.length && selected.every(function (value, index) {
          return value === correct[index];
        });

        if (matches) {
          setActivityComplete(form, form.dataset.success || "Верно.");
        } else {
          setFeedback(form, "error", form.dataset.error || "Ответ пока неточный. Попробуй ещё раз.");
        }
      });
    });
  }

  function setUpOpenExercises() {
    document.querySelectorAll("[data-open-exercise]").forEach(function (form) {
      const selfCheck = form.querySelector("[data-self-check]");
      const criteria = Array.from(form.querySelectorAll("[data-criterion]"));
      const confirmButton = form.querySelector("[data-confirm-self-check]");

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        const responseLength = Array.from(form.querySelectorAll("textarea, input[type='text']"))
          .map(function (field) { return field.value.trim(); })
          .join(" ").length;
        const minimum = Number(form.dataset.minLength || 20);

        if (responseLength < minimum) {
          setFeedback(form, "error", "Это пока слишком короткая попытка. Добавь исходные данные, действия и результат.");
          return;
        }

        if (selfCheck) selfCheck.hidden = false;
        setFeedback(form, "info", "Ответ сохранён. Теперь проверь его по смысловым критериям — точное совпадение текста не требуется.");
      });

      criteria.forEach(function (criterion) {
        criterion.addEventListener("change", function () {
          if (confirmButton) {
            confirmButton.disabled = !criteria.every(function (item) { return item.checked; });
          }
        });
      });

      if (confirmButton) {
        confirmButton.addEventListener("click", function () {
          if (!criteria.every(function (item) { return item.checked; })) return;
          setActivityComplete(form, "Самопроверка завершена. Алгоритм учитывает необходимые смысловые части.");
        });
      }
    });
  }

  function setUpCalculationExercise() {
    const form = document.querySelector("[data-calculation-exercise]");
    if (!form) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const expenses = Number(form.elements.expenses.value);
      const balance = Number(form.elements.balance.value);

      if (!form.elements.expenses.value || !form.elements.balance.value) {
        setFeedback(form, "error", "Заполни оба числа.");
      } else if (expenses === 50000 && balance === 50000) {
        setActivityComplete(form, "Верно: расходы составляют 50 000 ₽, и после них остаётся 50 000 ₽.");
      } else {
        setFeedback(form, "error", "Проверь сумму трёх расходов, а затем вычти её из дохода.");
      }
    });
  }

  function setUpQuiz() {
    const form = document.querySelector("[data-quiz]");
    if (!form) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const questions = Array.from(form.querySelectorAll("[data-quiz-question]"));
      let correctCount = 0;
      let unanswered = 0;

      questions.forEach(function (question) {
        const selected = question.querySelector("input:checked");
        const correct = selected && selected.value === question.dataset.correct;
        question.classList.toggle("is-correct", Boolean(correct));
        question.classList.toggle("is-incorrect", Boolean(selected) && !correct);
        if (!selected) unanswered += 1;
        if (correct) correctCount += 1;
      });

      if (correctCount === questions.length) {
        setActivityComplete(form, "Все четыре ответа верны.");
      } else if (unanswered) {
        setFeedback(form, "error", "Ответь на все вопросы. Верно сейчас: " + correctCount + " из " + questions.length + ".");
      } else {
        setFeedback(form, "error", "Верно " + correctCount + " из " + questions.length + ". Пересмотри отмеченные вопросы — правильные ответы пока не раскрываются.");
      }
    });
  }

  function setUpCheckpoint() {
    const form = document.querySelector("[data-checkpoint]");
    if (!form) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const ambiguity = form.elements.ambiguity.value.trim();
      const rule = form.elements.rule.value.trim();
      const algorithm = form.elements.algorithm.value.trim();
      const income = Number(form.elements["total-income"].value);
      const expenses = Number(form.elements["total-expenses"].value);
      const balance = Number(form.elements["total-balance"].value);

      if (ambiguity.length < 10 || rule.length < 15 || algorithm.length < 55) {
        setFeedback(form, "error", "Заполни первые три шага подробнее: неоднозначность, точное правило и последовательность действий.");
        return;
      }
      if (!form.elements["total-income"].value || !form.elements["total-expenses"].value || !form.elements["total-balance"].value) {
        setFeedback(form, "error", "Добавь все три результата вычислений.");
        return;
      }
      if (income !== 90000 || expenses !== 50000 || balance !== 40000) {
        setFeedback(form, "error", "Текстовая часть сохранена. Проверь отдельно сумму двух доходов, сумму четырёх расходов и остаток.");
        return;
      }

      setActivityComplete(form, "Checkpoint пройден: общий доход 90 000 ₽, расходы 50 000 ₽, остаток 40 000 ₽.");
    });
  }

  function setUpHints() {
    document.querySelectorAll("[data-hint-stack]").forEach(function (stack) {
      const button = stack.querySelector("[data-show-hint]");
      const hints = Array.from(stack.querySelectorAll("[data-hint]"));
      if (!button || !hints.length) return;

      button.addEventListener("click", function () {
        const nextHint = hints.find(function (hint) { return hint.hidden; });
        if (!nextHint) return;
        nextHint.hidden = false;
        const remaining = hints.filter(function (hint) { return hint.hidden; }).length;
        button.textContent = remaining ? "Показать следующую подсказку" : "Все подсказки открыты";
        button.disabled = remaining === 0;
      });
    });
  }

  function setUpPromptCopy() {
    const button = document.querySelector("[data-copy-prompt]");
    const source = document.querySelector("[data-prompt-source]");
    const feedback = document.querySelector("[data-copy-feedback]");
    if (!button || !source || !feedback) return;

    button.addEventListener("click", async function () {
      try {
        await navigator.clipboard.writeText(source.textContent.trim());
        feedback.className = "exercise-feedback is-success";
        feedback.textContent = "Prompt скопирован.";
        button.textContent = "Скопировано ✓";
      } catch (_error) {
        const temporary = document.createElement("textarea");
        temporary.value = source.textContent.trim();
        temporary.setAttribute("readonly", "");
        temporary.style.position = "fixed";
        temporary.style.opacity = "0";
        document.body.appendChild(temporary);
        temporary.select();
        const copied = document.execCommand("copy");
        temporary.remove();
        feedback.className = "exercise-feedback " + (copied ? "is-success" : "is-error");
        feedback.textContent = copied ? "Prompt скопирован." : "Не удалось скопировать. Выдели текст вручную.";
      }
    });
  }

  function setUpDrafts() {
    const draftStore = readJson(draftsKey, {});
    const lessonDrafts = draftStore[lessonId] || {};
    const fields = Array.from(document.querySelectorAll("[data-save-field]"));

    fields.forEach(function (field, index) {
      const activity = field.closest("[data-activity-id]");
      const key = field.id || field.name || ((activity ? activity.dataset.activityId : "field") + "-" + index);
      field.dataset.draftKey = key;
      if (typeof lessonDrafts[key] === "string") field.value = lessonDrafts[key];
      field.addEventListener("input", function () {
        lessonDrafts[key] = field.value;
        draftStore[lessonId] = lessonDrafts;
        writeJson(draftsKey, draftStore);
      });
    });
  }

  function setUpReflection() {
    const form = document.querySelector("[data-reflection]");
    if (!form) return;
    const reflectionStore = readJson(reflectionsKey, {});
    const saved = reflectionStore[lessonId] || {};

    Array.from(form.elements).forEach(function (field) {
      if (field.name && typeof saved[field.name] === "string") field.value = saved[field.name];
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const values = {};
      Array.from(form.querySelectorAll("textarea")).forEach(function (field) {
        values[field.name] = field.value;
      });
      reflectionStore[lessonId] = values;
      writeJson(reflectionsKey, reflectionStore);
      setFeedback(form, "success", "Ответы сохранены только в этом браузере.");
    });
  }

  completionButton.addEventListener("click", function () {
    window.setTimeout(function () {
      syncGate();
      const panel = document.querySelector("[data-completion-panel]");
      if (panel && !panel.hidden) panel.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 0);
  });

  syncActivityCards();
  setUpOrderingExercises();
  setUpChoiceExercises();
  setUpOpenExercises();
  setUpCalculationExercise();
  setUpQuiz();
  setUpCheckpoint();
  setUpHints();
  setUpPromptCopy();
  setUpDrafts();
  setUpReflection();
  syncGate();
})();
