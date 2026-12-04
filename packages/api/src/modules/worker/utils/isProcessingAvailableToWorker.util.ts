// Entity import
import { Processing } from "@modules/processing/entities/processing.entity";
import { Worker } from "../entities/worker.entity";

const isProcessingAvailableToWorker = (
  processing: Processing | null,
  worker: Worker,
): processing is Processing =>
  !!processing &&
  (processing.worker_id === null || processing.worker_id === worker.id);

export { isProcessingAvailableToWorker };
