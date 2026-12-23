import { queryOptions } from "@tanstack/react-query";

import { listQuizFunnels } from "./quiz.functions";

export const QUIZ_KEY = ["quiz-funnels"] as const;

export const quizListOptions = () =>
  queryOptions({
    queryKey: [...QUIZ_KEY, "list"] as const,
    queryFn: () => listQuizFunnels(),
  });
