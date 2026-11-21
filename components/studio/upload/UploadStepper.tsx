import { UPLOAD_STEPS, type UploadStep } from "./types";

interface UploadStepperProps {
  currentStep: UploadStep;
}

export default function UploadStepper({ currentStep }: UploadStepperProps) {
  const currentIndex = UPLOAD_STEPS.findIndex(
    (step) => step.id === currentStep,
  );

  return (
    <div className="mb-7 rounded-2xl border border-white/10 bg-[#101521] p-4 sm:p-5">
      <div className="flex items-center">
        {UPLOAD_STEPS.map((item, index) => {
          const active = item.id === currentStep;
          const completed = index < currentIndex;

          return (
            <div key={item.id} className="flex min-w-0 flex-1 items-center">
              <div className="flex shrink-0 items-center gap-2">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                    active
                      ? "bg-gradient-to-br from-[#FF4757] to-[#FFA502] text-white shadow-lg shadow-[#FF4757]/20"
                      : completed
                        ? "bg-green-500/20 text-green-400"
                        : "bg-white/10 text-gray-400"
                  }`}
                >
                  {completed ? "✓" : index + 1}
                </div>

                <span
                  className={`hidden text-sm font-medium sm:inline ${
                    active
                      ? "text-white"
                      : completed
                        ? "text-green-400"
                        : "text-gray-500"
                  }`}
                >
                  {item.label}
                </span>
              </div>

              {index !== UPLOAD_STEPS.length - 1 && (
                <div
                  className={`mx-2 h-px min-w-3 flex-1 sm:mx-4 ${
                    completed ? "bg-green-500/50" : "bg-white/10"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-center text-xs text-gray-400 sm:hidden">
        Step {currentIndex + 1} of {UPLOAD_STEPS.length}:{" "}
        {UPLOAD_STEPS[currentIndex]?.label}
      </p>
    </div>
  );
}
