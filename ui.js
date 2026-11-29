const getSaveKey = () =>
  `dialoid:save:${document.documentElement.dataset.init || "default"}`;

const speedKey = "dialoid:autoSpeed";

const createAuto = ({
  autoButton,
  speedButtons,
  currentMessage,
  revealNext,
  scrollToEnd,
}) => {
  const speeds = {
    "very-slow": 500,
    slow: 400,
    medium: 300,
    fast: 200,
    "very-fast": 100,
  };

  const countSyllables = (text) =>
    text
      .toLowerCase()
      .split(/\s+/)
      .reduce((total, word) => {
        const groups = word.match(/[aeiouy]+/g)?.length ?? 0;
        const silentE = groups > 1 && word.endsWith("e") ? 1 : 0;

        return total + Math.max(1, groups - silentE);
      }, 0);

  let timer = null;
  let msPerSyllable = speeds.medium;

  const selectSpeed = (name) => {
    const selected = speeds[name] ? name : "medium";

    msPerSyllable = speeds[selected];
    localStorage.setItem(speedKey, selected);

    speedButtons.forEach((speedButton) => {
      speedButton.classList.toggle(
        "selected",
        speedButton.dataset.speed === selected,
      );
    });
  };

  const delay = () =>
    Math.max(600, countSyllables(currentMessage().textContent) * msPerSyllable);

  const step = () => {
    if (!revealNext()) {
      set(false);
      return;
    }

    scrollToEnd();
    timer = setTimeout(step, delay());
  };

  const set = (active) => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }

    autoButton?.classList.toggle("active", active);

    if (active) step();
  };

  autoButton?.addEventListener("click", () => set(timer === null));

  speedButtons.forEach((speedButton) => {
    speedButton.addEventListener("click", () => {
      selectSpeed(speedButton.dataset.speed);
    });
  });

  selectSpeed(localStorage.getItem(speedKey));

  return { set };
};

const dialoidUI = () => {
  const screen = document.querySelector(".dialoid__screen");
  const nextButton = document.querySelector(".continue__btn");
  const autoButton = document.querySelector(".auto__btn");
  const menuContinueButton = document.querySelector("[data-continue]");
  const wrapper = document.querySelector(".dialoid__dialogues-wrapper");
  const speedButtons = [...document.querySelectorAll(".settings__option")];
  const dialogues = [
    ...document.querySelectorAll(".dialoid__dialogues .dialogue"),
  ];

  if (!nextButton || !screen || dialogues.length === 0) return false;

  let progress = null;

  const messagesOf = (dialogueIndex) =>
    dialogues[dialogueIndex].querySelectorAll(".dialogue__message");

  const findNext = () => {
    const startDialogue = progress ? progress.dialogueIndex : 0;
    const startMessage = progress ? progress.messageIndex + 1 : 0;

    for (
      let dialogueIndex = startDialogue;
      dialogueIndex < dialogues.length;
      dialogueIndex++
    ) {
      const messages = messagesOf(dialogueIndex);
      const messageIndex = dialogueIndex === startDialogue ? startMessage : 0;

      if (messageIndex < messages.length) return { dialogueIndex, messageIndex };
    }

    return null;
  };

  const render = () => {
    dialogues.forEach((dialogue, dialogueIndex) => {
      const isRevealed =
        progress !== null && dialogueIndex <= progress.dialogueIndex;
      const messages = messagesOf(dialogueIndex);
      let visibleCount = 0;

      if (isRevealed) {
        visibleCount =
          dialogueIndex === progress.dialogueIndex
            ? progress.messageIndex + 1
            : messages.length;
      }

      dialogue.classList.toggle("visible", isRevealed);
      dialogue
        .querySelector(".dialogue__speaker")
        ?.classList.toggle("visible", isRevealed);

      messages.forEach((message, messageIndex) => {
        message.classList.toggle("visible", messageIndex < visibleCount);
      });
    });
  };

  const saveState = () => {
    if (!progress) return;

    localStorage.setItem(
      getSaveKey(),
      JSON.stringify({
        id: dialogues[progress.dialogueIndex].dataset.id,
        messageIndex: progress.messageIndex,
      }),
    );

    if (menuContinueButton) {
      menuContinueButton.disabled = false;
    }
  };

  const revealNext = () => {
    const next = findNext();
    if (!next) return false;

    progress = next;
    render();
    saveState();
    return true;
  };

  const scrollToEnd = () => {
    requestAnimationFrame(() => {
      wrapper?.scrollTo({
        top: wrapper.scrollHeight,
        behavior: "smooth",
      });
    });
  };

  const auto = createAuto({
    autoButton,
    speedButtons,
    currentMessage: () =>
      messagesOf(progress.dialogueIndex)[progress.messageIndex],
    revealNext,
    scrollToEnd,
  });

  const startFresh = () => {
    progress = null;
    render();
    revealNext();
  };

  const restoreState = () => {
    const raw = localStorage.getItem(getSaveKey());
    if (!raw) {
      startFresh();
      return;
    }

    let saved;
    try {
      saved = JSON.parse(raw);
    } catch {
      startFresh();
      return;
    }

    const targetIndex = dialogues.findIndex(
      (dialogue) => dialogue.dataset.id === saved?.id,
    );
    if (targetIndex === -1) {
      startFresh();
      return;
    }

    const messages = messagesOf(targetIndex);
    if (messages.length === 0) {
      startFresh();
      return;
    }

    progress = {
      dialogueIndex: targetIndex,
      messageIndex: Math.max(
        0,
        Math.min(saved.messageIndex ?? 0, messages.length - 1),
      ),
    };
    render();
  };

  const startGame = (restore) => {
    auto.set(false);

    if (restore) {
      restoreState();
      scrollToEnd();
    } else {
      startFresh();
    }
  };

  const selectPage = (pageName) => {
    const pages = [...screen.querySelectorAll(".dialoid__page")];
    const page = pages.find((item) => item.dataset.page === pageName);
    if (!page) return false;

    pages.forEach((item) => {
      item.classList.toggle("dialoid__page-visible", item === page);
    });

    return true;
  };

  screen.addEventListener("click", (event) => {
    const target = event.target.closest("[data-page-select]");
    if (!target || !screen.contains(target)) return;
    if (!selectPage(target.dataset.pageSelect)) return;

    if (target.dataset.pageSelect !== "dialoid__game") {
      auto.set(false);
      return;
    }

    startGame(target.hasAttribute("data-continue"));
  });

  nextButton.addEventListener("click", () => {
    auto.set(false);
    revealNext();
    scrollToEnd();
  });

  if (menuContinueButton) {
    menuContinueButton.disabled = !localStorage.getItem(getSaveKey());
  }

  return true;
};

if (!dialoidUI()) {
  document.addEventListener("dialoid:rendered", dialoidUI, { once: true });
}
