"use client";

import { useState, type ChangeEvent, useEffect } from "react";
import { api } from "~/trpc/react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Line } from "react-chartjs-2";
import type { TrainedModel } from "~/types/model";
import { motion } from "framer-motion";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
);

interface NNConfig {
  learningRate: number;
  epochs: number;
  hiddenLayers: number;
  neuronsPerLayer: number;
}

interface TrainingResults {
  success: boolean;
  error?: string;
  training_loss: number; // We'll use the last value from the array
  validation_loss: number; // We'll use the last value from the array
  test_loss: number;
  r2_score: number;
  sample_predictions: Array<{
    actual: number;
    predicted: number;
  }>;
  training_history: {
    loss: number[];
    val_loss: number[];
    epochs: number[];
  };
}

interface TrainingProgress {
  current_epoch: number;
  current_loss: number;
  current_val_loss: number;
}

function TrainingHistoryChart({
  history,
}: {
  history: TrainingResults["training_history"];
}) {
  const data = {
    labels: history.epochs,
    datasets: [
      {
        label: "Training Loss",
        data: history.loss,
        borderColor: "rgb(75, 192, 192)",
        tension: 0.1,
      },
      {
        label: "Validation Loss",
        data: history.val_loss,
        borderColor: "rgb(255, 99, 132)",
        tension: 0.1,
      },
    ],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: {
        position: "top" as const,
      },
      title: {
        display: true,
        text: "Training History",
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        title: {
          display: true,
          text: "Loss",
        },
      },
      x: {
        title: {
          display: true,
          text: "Epoch",
        },
      },
    },
  };

  return <Line options={options} data={data} />;
}

function isTrainingResults(data: unknown): data is TrainingResults {
  const d = data as Partial<TrainingResults>;
  return (
    typeof d === "object" &&
    d !== null &&
    typeof d.training_loss === "number" &&
    typeof d.validation_loss === "number" &&
    typeof d.test_loss === "number" &&
    typeof d.r2_score === "number"
  );
}

function isTrainingProgress(data: unknown): data is TrainingProgress {
  const p = data as Partial<TrainingProgress>;
  return (
    typeof p === "object" &&
    p !== null &&
    typeof p.current_epoch === "number" &&
    typeof p.current_loss === "number" &&
    typeof p.current_val_loss === "number"
  );
}

export function NeuralNetworkForm() {
  const [file, setFile] = useState<File | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);

  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [targetOutput, setTargetOutput] = useState<string>("");

  const [nnConfig, setNNConfig] = useState<NNConfig>({
    learningRate: 0.001,
    epochs: 70,
    hiddenLayers: 2,
    neuronsPerLayer: 64,
  });

  const [results, setResults] = useState<TrainingResults | null>(null);
  const [isTraining, setIsTraining] = useState(false);
  const [modelName, setModelName] = useState("");
  const [savedModels, setSavedModels] = useState<TrainedModel[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
  const [trainingModelId, setTrainingModelId] = useState<string | null>(null);
  const [currentProgress, setCurrentProgress] =
    useState<TrainingProgress | null>(null);
  const [trainingError, setTrainingError] = useState<string | null>(null);

  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState(0.75);

  useEffect(() => {
    const successAudio = new Audio("/success.mp3");
    const ambientAudio = new Audio("/ambient.wav");

    ambientAudio.loop = true;
    ambientAudio.volume = 0.025;

    successAudio.volume = 0.25;

    setAudio(successAudio);

    const startAudio = () => {
      void ambientAudio.play().catch(console.error);
      document.removeEventListener("click", startAudio);
    };

    document.addEventListener("click", startAudio);

    return () => {
      ambientAudio.pause();
      document.removeEventListener("click", startAudio);
    };
  }, []);

  useEffect(() => {
    if (!isTraining) return;

    const audioContext = new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(
      440 * playbackRate,
      audioContext.currentTime,
    );

    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.1, audioContext.currentTime + 0.01);
    gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.1);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.1);

    return () => {
      void audioContext.close();
    };
  }, [playbackRate, isTraining]);

  useEffect(() => {
    if (currentProgress) {
      const progressPercent = currentProgress.current_epoch / nnConfig.epochs;
      const newPlaybackRate = 1 + progressPercent * 3;
      setPlaybackRate(newPlaybackRate);
    }
  }, [currentProgress, nnConfig.epochs]);

  const utils = api.useUtils();
  const trainMutation = api.neuralNetwork.train.useMutation({
    onSuccess: (data) => {
      setTrainingModelId(data.modelId);
    },
    onError: (error) => {
      console.error("Training failed:", error);
      setIsTraining(false);
    },
  });

  const { data: trainingStatus } = api.neuralNetwork.getStatus.useQuery(
    { modelId: trainingModelId ?? "" },
    {
      enabled: !!trainingModelId,
      refetchInterval: 1000,
    },
  );

  const { data: healthStatus } = api.neuralNetwork.health.useQuery(undefined, {
    refetchInterval: 10000,
  });

  const isDisabled =
    !file ||
    selectedFeatures.length === 0 ||
    !targetOutput ||
    isTraining ||
    !modelName ||
    !healthStatus?.isHealthy;

  useEffect(() => {
    if (!trainingStatus) return;

    const newIsTraining = trainingStatus.status === "training";
    setIsTraining(newIsTraining);

    if (
      trainingStatus.status === "training" &&
      trainingStatus.progress &&
      isTrainingProgress(trainingStatus.progress)
    ) {
      setCurrentProgress(trainingStatus.progress);
    } else if (
      trainingStatus.status === "completed" &&
      trainingStatus.metrics &&
      isTrainingResults(trainingStatus.metrics)
    ) {
      void audio?.play();
      setResults(trainingStatus.metrics);
      setIsTraining(false);
      setTrainingModelId(null);
      setCurrentProgress(null);
      void utils.model.getAll.invalidate();
    } else if (trainingStatus.status === "failed") {
      setTrainingError(trainingStatus.error ?? "Training failed.");
      setIsTraining(false);
      setTrainingModelId(null);
      setCurrentProgress(null);
    }
  }, [trainingStatus, utils.model.getAll, audio]);

  const { data: models } = api.model.getAll.useQuery();

  useEffect(() => {
    if (models) {
      const modelsWithDates = models.map((model) => ({
        ...model,
        createdAt: new Date(model.createdAt),
      }));
      setSavedModels(modelsWithDates);
    }
  }, [models]);

  const deleteMutation = api.model.delete.useMutation({
    onSuccess: () => {
      setSelectedModelId(null);
      setResults(null);
      void utils.model.getAll.invalidate();
    },
    onError: (error) => {
      console.error("Error deleting model:", error);
    },
  });

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (uploadedFile) {
      setFile(uploadedFile);
      const text = await uploadedFile.text();
      const firstLine = text.split("\n")[0];
      const csvHeaders =
        firstLine
          ?.split(",")
          .map((header) => header.trim().replace(/^["']|["']$/g, "")) ?? [];
      setHeaders(csvHeaders);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setTrainingError(null);
    setIsTraining(true);
    setResults(null);
    setCurrentProgress({
      current_epoch: 0,
      current_loss: 0,
      current_val_loss: 0,
    });

    const fileContent = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(reader.result as string);
      };
      reader.readAsDataURL(file);
    });

    try {
      const result = await trainMutation.mutateAsync({
        fileContent,
        fileName: file.name,
        selectedFeatures,
        targetOutput,
        modelName,
        nnConfig,
      });

      setTrainingModelId(result.modelId);
    } catch (error) {
      setIsTraining(false);
      setCurrentProgress(null);
      console.error("Training failed:", error);
    }
  };

  const handleModelSelect = (modelId: string) => {
    const model = savedModels.find((m) => m.id === modelId);
    if (model) {
      void audio?.play();
      setResults({
        success: true,
        training_loss: model.metrics.training_loss,
        validation_loss: model.metrics.validation_loss,
        test_loss: model.metrics.test_loss,
        r2_score: model.metrics.r2_score,
        sample_predictions: model.metrics.sample_predictions,
        training_history: model.metrics.training_history,
      });
      setSelectedModelId(modelId);
    }
  };

  const handleDeleteModel = async (modelId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this model?")) {
      deleteMutation.mutate({ id: modelId });
    }
  };

  return (
    <div className="w-full max-w-2xl p-4">
      {/* Health Status */}
      <div className="mb-4 flex items-center justify-end gap-2">
        <div
          className={`h-3 w-3 rounded-full ${
            healthStatus?.isHealthy ? "bg-green-500" : "bg-red-500"
          }`}
        />
        <span className="text-sm">
          ML Server: {healthStatus?.isHealthy ? "Online" : "Offline"}
        </span>
      </div>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* File Upload */}
        <div className="flex flex-col gap-2">
          <label className="font-semibold">Upload CSV Dataset</label>
          <input
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            className="rounded-lg border border-gray-300 p-2 text-white"
          />
          <a
            href="/sample-housing.csv"
            download
            className="text-sm text-white/70 underline"
          >
            Download a sample dataset
          </a>
        </div>

        {/* Feature Selection */}
        {headers.length > 0 && (
          <div className="flex flex-col gap-2">
            <label className="font-semibold">Select Input Features</label>
            <div className="flex flex-wrap gap-2">
              {headers.map((header) => (
                <label key={header} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedFeatures.includes(header)}
                    disabled={header === targetOutput}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedFeatures([...selectedFeatures, header]);
                      } else {
                        setSelectedFeatures(
                          selectedFeatures.filter((h) => h !== header),
                        );
                      }
                    }}
                  />
                  {header}
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Target Output Selection */}
        {headers.length > 0 && (
          <div className="flex flex-col gap-2">
            <label className="font-semibold">Select Target Output</label>
            <select
              value={targetOutput}
              onChange={(e) => {
                const nextTarget = e.target.value;
                setTargetOutput(nextTarget);
                setSelectedFeatures((current) =>
                  current.filter((header) => header !== nextTarget),
                );
              }}
              className="rounded-lg border border-gray-300 p-2 text-black"
            >
              <option value="">Select target...</option>
              {headers.map((header) => (
                <option key={header} value={header}>
                  {header}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Neural Network Configuration */}
        <div className="flex flex-col gap-2">
          <label className="font-semibold">Neural Network Configuration</label>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label>Model Name</label>
              <input
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="Enter model name"
                className="w-full rounded-lg border border-gray-300 p-2 text-black"
                required
              />
            </div>
            <div>
              <label>Learning Rate</label>
              <input
                type="number"
                step="0.001"
                min="0.0001"
                max="1"
                value={nnConfig.learningRate}
                onChange={(e) =>
                  setNNConfig({
                    ...nnConfig,
                    learningRate: parseFloat(e.target.value),
                  })
                }
                className="w-full rounded-lg border border-gray-300 p-2 text-black"
              />
            </div>
            <div>
              <label>Epochs</label>
              <input
                type="number"
                min="1"
                max="500"
                value={nnConfig.epochs}
                onChange={(e) =>
                  setNNConfig({ ...nnConfig, epochs: parseInt(e.target.value) })
                }
                className="w-full rounded-lg border border-gray-300 p-2 text-black"
              />
            </div>
            <div>
              <label>Hidden Layers</label>
              <input
                type="number"
                min="1"
                max="8"
                value={nnConfig.hiddenLayers}
                onChange={(e) =>
                  setNNConfig({
                    ...nnConfig,
                    hiddenLayers: parseInt(e.target.value),
                  })
                }
                className="w-full rounded-lg border border-gray-300 p-2 text-black"
              />
            </div>
            <div>
              <label>Neurons per Layer</label>
              <input
                type="number"
                min="1"
                max="256"
                value={nnConfig.neuronsPerLayer}
                onChange={(e) =>
                  setNNConfig({
                    ...nnConfig,
                    neuronsPerLayer: parseInt(e.target.value),
                  })
                }
                className="w-full rounded-lg border border-gray-300 p-2 text-black"
              />
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <motion.button
          whileHover={{ scale: !isDisabled ? 1.05 : 1 }}
          whileTap={{ scale: !isDisabled ? 0.95 : 1 }}
          type="submit"
          className="rounded-full bg-white/10 px-10 py-3 font-semibold hover:bg-white/20 disabled:opacity-50"
          disabled={isDisabled}
        >
          {isTraining ? "Training..." : "Train Neural Network"}
        </motion.button>

        {/* Training Progress */}
        {isTraining && currentProgress && (
          <div className="mt-4 rounded-lg border p-4">
            <h4 className="mb-2 font-semibold">Training Progress</h4>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>Current Epoch:</span>
                <span>
                  {currentProgress.current_epoch} / {nnConfig.epochs}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-gray-200">
                <div
                  className="h-2.5 rounded-full bg-blue-600 transition-all duration-300"
                  style={{
                    width: `${(currentProgress.current_epoch / nnConfig.epochs) * 100}%`,
                  }}
                ></div>
              </div>
              <div className="flex justify-between">
                <span>Training Loss:</span>
                <span>{currentProgress.current_loss.toFixed(4)}</span>
              </div>
              <div className="flex justify-between">
                <span>Validation Loss:</span>
                <span>{currentProgress.current_val_loss.toFixed(4)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Results Section */}
        {results && (
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
            key={selectedModelId ?? "training"}
          >
            <div className="mt-4 rounded-lg border border-gray-300 p-4">
              <h3 className="mb-2 text-lg font-semibold">Training Results</h3>

              {/* Training History Chart */}
              <div className="mb-6">
                <TrainingHistoryChart history={results.training_history} />
              </div>

              <div className="mb-4 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Training Loss</p>
                  <p className="text-lg font-medium">
                    {typeof results.training_loss === "number"
                      ? results.training_loss.toFixed(4)
                      : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Validation Loss</p>
                  <p className="text-lg font-medium">
                    {typeof results.validation_loss === "number"
                      ? results.validation_loss.toFixed(4)
                      : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Test Loss</p>
                  <p className="text-lg font-medium">
                    {typeof results.test_loss === "number"
                      ? results.test_loss.toFixed(4)
                      : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">R² Score</p>
                  <p className="text-lg font-medium">
                    {typeof results.r2_score === "number"
                      ? results.r2_score.toFixed(4)
                      : "N/A"}
                  </p>
                </div>
              </div>

              {results.sample_predictions &&
                results.sample_predictions.length > 0 && (
                  <>
                    <h4 className="text-md mb-2 font-semibold">
                      Sample Predictions
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="min-w-full table-auto">
                        <thead>
                          <tr className="bg-gray-100">
                            <th className="px-4 py-2 text-black">Actual</th>
                            <th className="px-4 py-2 text-black">Predicted</th>
                            <th className="px-4 py-2 text-black">Difference</th>
                          </tr>
                        </thead>
                        <tbody>
                          {results.sample_predictions.map((pred, idx) => (
                            <tr key={idx} className="border-t">
                              <td className="px-4 py-2">
                                {pred.actual.toFixed(2)}
                              </td>
                              <td className="px-4 py-2">
                                {pred.predicted.toFixed(2)}
                              </td>
                              <td className="px-4 py-2">
                                {(pred.actual - pred.predicted).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
            </div>
          </motion.div>
        )}

        {/* Error Message */}
        {(trainingError ?? trainMutation.error?.message) && (
          <div className="mt-4 rounded-lg border border-red-300 bg-red-50 p-4 text-red-700">
            {trainingError ?? trainMutation.error?.message}
          </div>
        )}

        {/* Saved Models Section */}
        {savedModels.length > 0 && (
          <div className="mt-4 rounded-lg border border-gray-300 p-4">
            <h3 className="mb-2 text-lg font-semibold">Saved Models</h3>
            <div className="space-y-2">
              {savedModels.map((model) => (
                <div
                  key={model.id}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 transition-colors ${
                    selectedModelId === model.id
                      ? "border-blue-500"
                      : "border-gray-200 hover:border-blue-300"
                  }`}
                  onClick={() => handleModelSelect(model.id)}
                >
                  <div>
                    <h4 className="font-medium">{model.name}</h4>
                    <p className="text-sm text-gray-300">
                      Target: {model.target} | R² Score:{" "}
                      {model.metrics?.r2_score?.toFixed(4) ?? "N/A"}
                    </p>
                    <p className="text-sm text-gray-300">
                      Features: {model.features.join(", ")}
                    </p>
                    <p className="text-sm text-gray-300">
                      Config: {model.config.hiddenLayers} layers,{" "}
                      {model.config.neuronsPerLayer} neurons/layer
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="text-sm text-gray-400">
                      {new Date(model.createdAt).toLocaleDateString()}
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="text-sm text-red-500 hover:text-red-700"
                        onClick={(e) => handleDeleteModel(model.id, e)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
