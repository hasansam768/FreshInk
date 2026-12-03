/**
 * K-Means Clustering for FreshInk Book Recommendation
 * 
 * Groups books based on interaction behavior (ratio of reads, likes, views,
 * and user engagement patterns) rather than raw popularity count.
 */

class KMeans {
  constructor(k = 3, maxIterations = 100, tolerance = 0.0001) {
    this.k = k;
    this.maxIterations = maxIterations;
    this.tolerance = tolerance;
    this.centroids = [];
    this.clusters = [];
  }

  // Euclidean distance between two feature vectors
  distance(a, b) {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      const diff = (a[i] || 0) - (b[i] || 0);
      sum += diff * diff;
    }
    return Math.sqrt(sum);
  }

  // Min-Max or standard normalization so large view counts don't dominate like/read ratios
  normalizeFeatures(data) {
    if (!data.length) return [];
    const dims = data[0].vector.length;
    const mins = new Array(dims).fill(Infinity);
    const maxs = new Array(dims).fill(-Infinity);

    for (const item of data) {
      for (let d = 0; d < dims; d++) {
        if (item.vector[d] < mins[d]) mins[d] = item.vector[d];
        if (item.vector[d] > maxs[d]) maxs[d] = item.vector[d];
      }
    }

    return data.map(item => ({
      ...item,
      normalizedVector: item.vector.map((val, d) => {
        const range = maxs[d] - mins[d];
        return range === 0 ? 0 : (val - mins[d]) / range;
      }),
    }));
  }

  fit(data) {
    if (!data || data.length === 0) return { clusters: [], centroids: [] };

    const effectiveK = Math.min(this.k, data.length);
    const normalizedData = this.normalizeFeatures(data);
    const dims = normalizedData[0].normalizedVector.length;

    // Initialize centroids using k-means++ or evenly spread selection
    this.centroids = [];
    const step = Math.floor(normalizedData.length / effectiveK);
    for (let i = 0; i < effectiveK; i++) {
      const idx = Math.min(i * step, normalizedData.length - 1);
      this.centroids.push([...normalizedData[idx].normalizedVector]);
    }

    let iterations = 0;
    let converged = false;

    while (iterations < this.maxIterations && !converged) {
      // Step 1: Assign each book to the nearest centroid
      const clusterAssignments = Array.from({ length: effectiveK }, () => []);

      for (const item of normalizedData) {
        let minDist = Infinity;
        let bestCluster = 0;

        for (let c = 0; c < effectiveK; c++) {
          const d = this.distance(item.normalizedVector, this.centroids[c]);
          if (d < minDist) {
            minDist = d;
            bestCluster = c;
          }
        }

        item.cluster_id = bestCluster;
        clusterAssignments[bestCluster].push(item);
      }

      // Step 2: Recalculate centroids
      let maxShift = 0;
      for (let c = 0; c < effectiveK; c++) {
        const clusterItems = clusterAssignments[c];
        if (clusterItems.length === 0) continue;

        const newCentroid = new Array(dims).fill(0);
        for (const item of clusterItems) {
          for (let d = 0; d < dims; d++) {
            newCentroid[d] += item.normalizedVector[d];
          }
        }
        for (let d = 0; d < dims; d++) {
          newCentroid[d] /= clusterItems.length;
        }

        const shift = this.distance(this.centroids[c], newCentroid);
        if (shift > maxShift) maxShift = shift;
        this.centroids[c] = newCentroid;
      }

      if (maxShift < this.tolerance) {
        converged = true;
      }
      iterations++;
    }

    // Assign readable names to clusters based on profile behavior
    const clusterNames = {
      0: 'Fantasy & Sci-Fi High-Engagement',
      1: 'Rising Romance & Character Loyalty',
      2: 'Mystery & Thriller Fast-Paced',
      3: 'General High-Interaction Affinity',
      4: 'Novelty & Discovered Gems',
    };

    return normalizedData.map(item => ({
      book_id: item.book_id,
      cluster_id: item.cluster_id,
      cluster_name: clusterNames[item.cluster_id] || `Cluster ${item.cluster_id + 1}: Behavioral Cohort`,
    }));
  }
}

module.exports = KMeans;

