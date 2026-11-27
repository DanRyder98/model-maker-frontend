export interface TrainedModel {
  id: string;
  name: string;
  features: string[];
  target: string;
  config: {
    learningRate: number;
    epochs: number;
    hiddenLayers: number;
    neuronsPerLayer: number;
  };
  metrics: {
    training_loss: number;
    validation_loss: number;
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
  };
  status: "training" | "completed" | "failed";
  error?: string | null;
  progress?: {
    current_epoch: number;
    current_loss: number;
    current_val_loss: number;
  } | null;
  createdAt: Date;
}
