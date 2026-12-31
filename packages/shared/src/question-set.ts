import type { AskUserQuestionsPayload, PaperclipQuestionSetPayload } from "./types/issue.js";

function syntheticOptionId(existing: readonly string[], preferred: string): string {
  const ids = new Set(existing);
  let candidate = preferred;
  for (let suffix = 2; ids.has(candidate); suffix += 1) candidate = `${preferred}_${suffix}`;
  return candidate;
}

/** Project a complete canonical form into the legacy storage/answer contract. */
export function questionSetToAskUserQuestionsPayload(
  questionSet: PaperclipQuestionSetPayload,
): AskUserQuestionsPayload {
  return {
    version: 1,
    ...(questionSet.title ? { title: questionSet.title.slice(0, 240) } : {}),
    ...(questionSet.submitLabel ? { submitLabel: questionSet.submitLabel.slice(0, 120) } : {}),
    questionSet,
    questions: questionSet.questions.map((question) => {
      const options = (question.options ?? []).map(({ id, label, description }) => ({
        id, label, ...(description !== undefined ? { description } : {}),
      }));
      const freeTextOption = question.answerMode === "text"
        ? {
            id: "paperclip_text_answer",
            label: question.header || "回答を入力",
            ...(question.textValidation?.inputType
              ? { description: `${question.textValidation.inputType} 形式で入力してください` } : {}),
            freeText: true as const,
          }
        : question.customAnswer?.enabled
          ? {
              id: syntheticOptionId(options.map((option) => option.id), "paperclip_custom_answer"),
              label: question.customAnswer.label || "その他",
              ...(question.customAnswer.placeholder !== undefined
                ? { description: question.customAnswer.placeholder } : {}),
              freeText: true as const,
            }
          : null;
      return {
        id: question.id,
        prompt: question.prompt,
        ...((question.helpText || question.header) ? { helpText: question.helpText ?? question.header } : {}),
        selectionMode: question.answerMode === "multi_select" ? "multi" : "single",
        required: question.required,
        allowOther: freeTextOption !== null,
        options: freeTextOption ? [...options, freeTextOption] : options,
      };
    }),
  };
}


export function onboardingWelcomeQuestionPayload(): AskUserQuestionsPayload {
  return questionSetToAskUserQuestionsPayload({
    schema: "paperclip.question_set.v1",
    submitLabel: "続ける",
    questions: [{
      id: "what_next",
      prompt: "最初に何をしますか？",
      helpText: "目標についてのインタビューを選択した場合、登録時の名前とメールアドレスを使って、あなたの仕事に関する公開情報を検索します。",
      answerMode: "single_select",
      required: true,
      options: [
        { id: "interview", label: "目標についてインタビューしてもらう", recommended: true },
        { id: "show_capabilities", label: "Paperclip でできることを教えてもらう" },
        { id: "do_task", label: "タスクの達成を手伝ってもらう" },
      ],
    }, {
      id: "task_description",
      prompt: "手伝ってほしいタスクの内容を入力してください",
      answerMode: "text",
      required: false,
    }],
  });
}
