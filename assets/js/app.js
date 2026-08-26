(function () {
  "use strict";

  const progressKey = "education-course-progress-v1";
  const lastVisitedKey = "education-course-last-visited-v1";
  const firstLessonId = "level-0-module-0-lesson-1";

  function readCompletedLessons() {
    try {
      const value = JSON.parse(window.localStorage.getItem(progressKey) || "[]");
      return new Set(Array.isArray(value) ? value : []);
    } catch (_error) {
      return new Set();
    }
  }

  function saveCompletedLessons(completedLessons) {
    try {
      window.localStorage.setItem(progressKey, JSON.stringify(Array.from(completedLessons)));
    } catch (_error) {
      // The site remains usable when browser storage is unavailable.
    }
  }

  function readLastVisitedLesson() {
    try {
      return window.localStorage.getItem(lastVisitedKey);
    } catch (_error) {
      return null;
    }
  }

  function markLessonVisited() {
    const completionButton = document.querySelector("[data-complete-lesson]");
    if (!completionButton) return;

    try {
      window.localStorage.setItem(lastVisitedKey, completionButton.dataset.completeLesson);
    } catch (_error) {
      // This is an optional convenience, so no fallback is required.
    }
  }

  function updateCourseProgress() {
    const completedLessons = readCompletedLessons();
    const lessonIsComplete = completedLessons.has(firstLessonId);
    const lessonWasVisited = readLastVisitedLesson() === firstLessonId;
    const percentage = lessonIsComplete ? 100 : 0;

    document.querySelectorAll("[data-progress-value]").forEach(function (element) {
      element.textContent = percentage + "%";
    });

    document.querySelectorAll("[data-progress-fill]").forEach(function (element) {
      element.style.width = percentage + "%";
    });

    document.querySelectorAll("[data-progress-bar]").forEach(function (element) {
      element.setAttribute("aria-valuenow", String(percentage));
    });

    document.querySelectorAll('[data-lesson-item="' + firstLessonId + '"]').forEach(function (element) {
      element.classList.toggle("is-complete", lessonIsComplete);
    });

    document.querySelectorAll('[data-lesson-state="' + firstLessonId + '"]').forEach(function (element) {
      if (lessonIsComplete) {
        element.textContent = "Завершён";
      } else if (lessonWasVisited) {
        element.textContent = "В процессе";
      } else {
        element.textContent = "Не начат";
      }
    });

    document.querySelectorAll("[data-module-state]").forEach(function (element) {
      element.textContent = lessonIsComplete ? "Модуль завершён" : "Можно начать";
    });

    document.querySelectorAll("[data-progress-message]").forEach(function (element) {
      element.textContent = lessonIsComplete
        ? "Готово — первый урок завершён."
        : lessonWasVisited
          ? "Продолжайте с того места, где остановились."
          : "Можно начинать в удобном темпе.";
    });

    document.querySelectorAll("[data-continue-link]").forEach(function (element) {
      element.firstChild.textContent = lessonIsComplete
        ? "Повторить Lesson 0.1 "
        : lessonWasVisited
          ? "Продолжить Lesson 0.1 "
          : "Начать Lesson 0.1 ";
    });

    document.querySelectorAll("[data-complete-lesson]").forEach(function (button) {
      const isComplete = completedLessons.has(button.dataset.completeLesson);
      button.setAttribute("aria-pressed", String(isComplete));
      button.classList.toggle("is-complete", isComplete);
      button.firstChild.textContent = isComplete ? "Урок завершён " : "Завершить урок ";
    });
  }

  function setUpCompletionButtons() {
    document.querySelectorAll("[data-complete-lesson]").forEach(function (button) {
      button.addEventListener("click", function () {
        const completedLessons = readCompletedLessons();
        const lessonId = button.dataset.completeLesson;

        if (completedLessons.has(lessonId)) {
          completedLessons.delete(lessonId);
        } else {
          completedLessons.add(lessonId);
        }

        saveCompletedLessons(completedLessons);
        updateCourseProgress();
      });
    });
  }

  function setUpNavigation() {
    const toggle = document.querySelector("[data-nav-toggle]");
    const navigation = document.querySelector("[data-nav]");

    if (!toggle || !navigation) return;

    function closeNavigation() {
      toggle.setAttribute("aria-expanded", "false");
      navigation.classList.remove("is-open");
    }

    toggle.addEventListener("click", function () {
      const willOpen = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(willOpen));
      navigation.classList.toggle("is-open", willOpen);
    });

    navigation.addEventListener("click", function (event) {
      if (event.target.closest("a")) closeNavigation();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeNavigation();
        toggle.focus();
      }
    });

    document.addEventListener("click", function (event) {
      if (!navigation.contains(event.target) && !toggle.contains(event.target)) {
        closeNavigation();
      }
    });
  }

  function setUpReadingProgress() {
    const indicator = document.querySelector("[data-reading-progress]");
    if (!indicator) return;

    function updateReadingProgress() {
      const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
      const percentage = scrollableHeight > 0
        ? Math.min(100, Math.max(0, (window.scrollY / scrollableHeight) * 100))
        : 0;
      indicator.style.width = percentage + "%";
    }

    updateReadingProgress();
    window.addEventListener("scroll", updateReadingProgress, { passive: true });
    window.addEventListener("resize", updateReadingProgress);
  }

  document.querySelectorAll("[data-current-year]").forEach(function (element) {
    element.textContent = new Date().getFullYear();
  });

  markLessonVisited();
  setUpCompletionButtons();
  setUpNavigation();
  setUpReadingProgress();
  updateCourseProgress();
})();
