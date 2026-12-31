import type { SortAlgoId } from '../algorithms/algoGridAndSortEngine.ts';
import type { AdvSortAlgoId } from '../algorithms/algoStructuresEngine.ts';
import type { ExtendedSortAlgoId } from '../algorithms/algoSortExtendedEngine.ts';

export type CodeLang = 'python' | 'cpp' | 'rust' | 'js';
export type SortCodeTarget =
  | SortAlgoId
  | AdvSortAlgoId
  | ExtendedSortAlgoId
  | 'binary_search'
  | 'quickselect'
  | 'exponential_search'
  | 'ternary_search';

export function getSortAlgoCode(algo: SortCodeTarget, lang: CodeLang): string {
  const templates: Record<SortCodeTarget, Record<CodeLang, string>> = {
    quicksort: {
      python: `def quicksort(arr: list[int], lo: int = 0, hi: int | None = None) -> list[int]:
    if hi is None:
        hi = len(arr) - 1
    if lo < hi:
        pivot = arr[hi]
        i = lo
        for j in range(lo, hi):
            if arr[j] <= pivot:
                arr[i], arr[j] = arr[j], arr[i]
                i += 1
        arr[i], arr[hi] = arr[hi], arr[i]
        quicksort(arr, lo, i - 1)
        quicksort(arr, i + 1, hi)
    return arr`,
      cpp: `void quicksort(std::vector<int>& a, int lo, int hi) {
    if (lo >= hi) return;
    int pivot = a[hi], i = lo;
    for (int j = lo; j < hi; ++j) {
        if (a[j] <= pivot) std::swap(a[i++], a[j]);
    }
    std::swap(a[i], a[hi]);
    quicksort(a, lo, i - 1);
    quicksort(a, i + 1, hi);
}`,
      rust: `pub fn quicksort(arr: &mut [i32]) {
    if arr.len() <= 1 { return; }
    let hi = arr.len() - 1;
    let pivot = arr[hi];
    let mut i = 0;
    for j in 0..hi {
        if arr[j] <= pivot {
            arr.swap(i, j);
            i += 1;
        }
    }
    arr.swap(i, hi);
    quicksort(&mut arr[..i]);
    quicksort(&mut arr[i + 1..]);
}`,
      js: `function quicksort(arr, lo = 0, hi = arr.length - 1) {
  if (lo >= hi) return arr;
  const pivot = arr[hi];
  let i = lo;
  for (let j = lo; j < hi; j++) {
    if (arr[j] <= pivot) {
      [arr[i], arr[j]] = [arr[j], arr[i]];
      i++;
    }
  }
  [arr[i], arr[hi]] = [arr[hi], arr[i]];
  quicksort(arr, lo, i - 1);
  quicksort(arr, i + 1, hi);
  return arr;
}`,
    },

    mergesort: {
      python: `def mergesort(arr: list[int]) -> list[int]:
    if len(arr) <= 1:
        return arr
    mid = len(arr) // 2
    left = mergesort(arr[:mid])
    right = mergesort(arr[mid:])
    res, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            res.append(left[i]); i += 1
        else:
            res.append(right[j]); j += 1
    return res + left[i:] + right[j:]`,
      cpp: `void merge(std::vector<int>& a, int lo, int mid, int hi) {
    std::vector<int> left(a.begin() + lo, a.begin() + mid + 1);
    std::vector<int> right(a.begin() + mid + 1, a.begin() + hi + 1);
    size_t i = 0, j = 0;
    int k = lo;
    while (i < left.size() && j < right.size())
        a[k++] = (left[i] <= right[j]) ? left[i++] : right[j++];
    while (i < left.size()) a[k++] = left[i++];
    while (j < right.size()) a[k++] = right[j++];
}

void mergesort(std::vector<int>& a, int lo, int hi) {
    if (lo >= hi) return;
    int mid = lo + (hi - lo) / 2;
    mergesort(a, lo, mid);
    mergesort(a, mid + 1, hi);
    merge(a, lo, mid, hi);
}`,
      rust: `pub fn mergesort(arr: &mut [i32]) {
    let n = arr.len();
    if n <= 1 { return; }
    let mid = n / 2;
    mergesort(&mut arr[..mid]);
    mergesort(&mut arr[mid..]);
    let left = arr[..mid].to_vec();
    let right = arr[mid..].to_vec();
    let (mut i, mut j, mut k) = (0, 0, 0);
    while i < left.len() && j < right.len() {
        if left[i] <= right[j] { arr[k] = left[i]; i += 1; }
        else { arr[k] = right[j]; j += 1; }
        k += 1;
    }
    while i < left.len() { arr[k] = left[i]; i += 1; k += 1; }
    while j < right.len() { arr[k] = right[j]; j += 1; k += 1; }
}`,
      js: `function mergesort(arr) {
  if (arr.length <= 1) return arr;
  const mid = Math.floor(arr.length / 2);
  const left = mergesort(arr.slice(0, mid));
  const right = mergesort(arr.slice(mid));
  const out = [];
  let i = 0, j = 0;
  while (i < left.length && j < right.length) {
    out.push(left[i] <= right[j] ? left[i++] : right[j++]);
  }
  return out.concat(left.slice(i), right.slice(j));
}`,
    },

    heapsort: {
      python: `def heapsort(arr: list[int]) -> list[int]:
    n = len(arr)
    def heapify(size: int, root: int):
        largest = root
        l, r = 2 * root + 1, 2 * root + 2
        if l < size and arr[l] > arr[largest]: largest = l
        if r < size and arr[r] > arr[largest]: largest = r
        if largest != root:
            arr[root], arr[largest] = arr[largest], arr[root]
            heapify(size, largest)

    for i in range(n // 2 - 1, -1, -1):
        heapify(n, i)
    for i in range(n - 1, 0, -1):
        arr[0], arr[i] = arr[i], arr[0]
        heapify(i, 0)
    return arr`,
      cpp: `void heapify(std::vector<int>& a, int n, int root) {
    int largest = root, l = 2 * root + 1, r = 2 * root + 2;
    if (l < n && a[l] > a[largest]) largest = l;
    if (r < n && a[r] > a[largest]) largest = r;
    if (largest != root) {
        std::swap(a[root], a[largest]);
        heapify(a, n, largest);
    }
}

void heapsort(std::vector<int>& a) {
    int n = static_cast<int>(a.size());
    for (int i = n / 2 - 1; i >= 0; --i) heapify(a, n, i);
    for (int i = n - 1; i > 0; --i) {
        std::swap(a[0], a[i]);
        heapify(a, i, 0);
    }
}`,
      rust: `fn heapify(arr: &mut [i32], n: usize, mut root: usize) {
    loop {
        let (mut largest, l, r) = (root, 2 * root + 1, 2 * root + 2);
        if l < n && arr[l] > arr[largest] { largest = l; }
        if r < n && arr[r] > arr[largest] { largest = r; }
        if largest == root { break; }
        arr.swap(root, largest);
        root = largest;
    }
}

pub fn heapsort(arr: &mut [i32]) {
    let n = arr.len();
    for i in (0..n / 2).rev() { heapify(arr, n, i); }
    for i in (1..n).rev() {
        arr.swap(0, i);
        heapify(arr, i, 0);
    }
}`,
      js: `function heapsort(arr) {
  const n = arr.length;
  const heapify = (size, root) => {
    let largest = root, l = 2 * root + 1, r = 2 * root + 2;
    if (l < size && arr[l] > arr[largest]) largest = l;
    if (r < size && arr[r] > arr[largest]) largest = r;
    if (largest !== root) {
      [arr[root], arr[largest]] = [arr[largest], arr[root]];
      heapify(size, largest);
    }
  };
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) heapify(n, i);
  for (let i = n - 1; i > 0; i--) {
    [arr[0], arr[i]] = [arr[i], arr[0]];
    heapify(i, 0);
  }
  return arr;
}`,
    },

    insertion: {
      python: `def insertion_sort(arr: list[int]) -> list[int]:
    for i in range(1, len(arr)):
        key = arr[i]
        j = i - 1
        while j >= 0 and arr[j] > key:
            arr[j + 1] = arr[j]
            j -= 1
        arr[j + 1] = key
    return arr`,
      cpp: `void insertion_sort(std::vector<int>& a) {
    for (size_t i = 1; i < a.size(); ++i) {
        int key = a[i];
        int j = static_cast<int>(i) - 1;
        while (j >= 0 && a[j] > key) {
            a[j + 1] = a[j];
            --j;
        }
        a[j + 1] = key;
    }
}`,
      rust: `pub fn insertion_sort(arr: &mut [i32]) {
    for i in 1..arr.len() {
        let key = arr[i];
        let mut j = i;
        while j > 0 && arr[j - 1] > key {
            arr[j] = arr[j - 1];
            j -= 1;
        }
        arr[j] = key;
    }
}`,
      js: `function insertionSort(arr) {
  for (let i = 1; i < arr.length; i++) {
    const key = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j] > key) {
      arr[j + 1] = arr[j];
      j--;
    }
    arr[j + 1] = key;
  }
  return arr;
}`,
    },

    selection: {
      python: `def selection_sort(arr: list[int]) -> list[int]:
    n = len(arr)
    for i in range(n):
        min_idx = i
        for j in range(i + 1, n):
            if arr[j] < arr[min_idx]:
                min_idx = j
        arr[i], arr[min_idx] = arr[min_idx], arr[i]
    return arr`,
      cpp: `void selection_sort(std::vector<int>& a) {
    for (size_t i = 0; i < a.size(); ++i) {
        size_t min_idx = i;
        for (size_t j = i + 1; j < a.size(); ++j)
            if (a[j] < a[min_idx]) min_idx = j;
        std::swap(a[i], a[min_idx]);
    }
}`,
      rust: `pub fn selection_sort(arr: &mut [i32]) {
    for i in 0..arr.len() {
        let mut min_idx = i;
        for j in (i + 1)..arr.len() {
            if arr[j] < arr[min_idx] { min_idx = j; }
        }
        arr.swap(i, min_idx);
    }
}`,
      js: `function selectionSort(arr) {
  for (let i = 0; i < arr.length; i++) {
    let minIdx = i;
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[j] < arr[minIdx]) minIdx = j;
    }
    [arr[i], arr[minIdx]] = [arr[minIdx], arr[i]];
  }
  return arr;
}`,
    },

    bubble: {
      python: `def bubble_sort(arr: list[int]) -> list[int]:
    n = len(arr)
    for i in range(n):
        swapped = False
        for j in range(0, n - 1 - i):
            if arr[j] > arr[j + 1]:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
                swapped = True
        if not swapped:
            break
    return arr`,
      cpp: `void bubble_sort(std::vector<int>& a) {
    for (size_t i = 0; i < a.size(); ++i) {
        bool swapped = false;
        for (size_t j = 0; j + 1 < a.size() - i; ++j) {
            if (a[j] > a[j + 1]) {
                std::swap(a[j], a[j + 1]);
                swapped = true;
            }
        }
        if (!swapped) break;
    }
}`,
      rust: `pub fn bubble_sort(arr: &mut [i32]) {
    let n = arr.len();
    for i in 0..n {
        let mut swapped = false;
        for j in 0..(n - 1 - i) {
            if arr[j] > arr[j + 1] {
                arr.swap(j, j + 1);
                swapped = true;
            }
        }
        if !swapped { break; }
    }
}`,
      js: `function bubbleSort(arr) {
  for (let i = 0; i < arr.length; i++) {
    let swapped = false;
    for (let j = 0; j < arr.length - 1 - i; j++) {
      if (arr[j] > arr[j + 1]) {
        [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        swapped = true;
      }
    }
    if (!swapped) break;
  }
  return arr;
}`,
    },

    shell: {
      python: `def shell_sort(arr: list[int]) -> list[int]:
    gap = len(arr) // 2
    while gap > 0:
        for i in range(gap, len(arr)):
            temp, j = arr[i], i
            while j >= gap and arr[j - gap] > temp:
                arr[j] = arr[j - gap]
                j -= gap
            arr[j] = temp
        gap //= 2
    return arr`,
      cpp: `void shell_sort(std::vector<int>& a) {
    for (size_t gap = a.size() / 2; gap > 0; gap /= 2) {
        for (size_t i = gap; i < a.size(); ++i) {
            int temp = a[i];
            size_t j = i;
            while (j >= gap && a[j - gap] > temp) {
                a[j] = a[j - gap];
                j -= gap;
            }
            a[j] = temp;
        }
    }
}`,
      rust: `pub fn shell_sort(arr: &mut [i32]) {
    let mut gap = arr.len() / 2;
    while gap > 0 {
        for i in gap..arr.len() {
            let temp = arr[i];
            let mut j = i;
            while j >= gap && arr[j - gap] > temp {
                arr[j] = arr[j - gap];
                j -= gap;
            }
            arr[j] = temp;
        }
        gap /= 2;
    }
}`,
      js: `function shellSort(arr) {
  for (let gap = Math.floor(arr.length / 2); gap > 0; gap = Math.floor(gap / 2)) {
    for (let i = gap; i < arr.length; i++) {
      const temp = arr[i];
      let j = i;
      while (j >= gap && arr[j - gap] > temp) {
        arr[j] = arr[j - gap];
        j -= gap;
      }
      arr[j] = temp;
    }
  }
  return arr;
}`,
    },

    radix_lsd: {
      python: `def radix_sort_lsd(arr: list[int]) -> list[int]:
    if not arr:
        return arr
    offset = -min(arr) if min(arr) < 0 else 0
    shifted = [x + offset for x in arr]
    exp, max_val = 1, max(shifted)
    while max_val // exp > 0:
        buckets = [[] for _ in range(10)]
        for x in shifted:
            buckets[(x // exp) % 10].append(x)
        shifted = [x for b in buckets for x in b]
        exp *= 10
    return [x - offset for x in shifted]`,
      cpp: `void radix_sort_lsd(std::vector<int>& a) {
    if (a.empty()) return;
    int min_v = *std::min_element(a.begin(), a.end());
    long long offset = min_v < 0 ? -static_cast<long long>(min_v) : 0;
    std::vector<long long> s(a.size());
    for (size_t i = 0; i < a.size(); ++i) s[i] = a[i] + offset;
    long long max_v = *std::max_element(s.begin(), s.end());
    for (long long exp = 1; max_v / exp > 0; exp *= 10) {
        std::vector<long long> buckets[10];
        for (long long v : s) buckets[(v / exp) % 10].push_back(v);
        size_t idx = 0;
        for (int b = 0; b < 10; ++b)
            for (long long v : buckets[b]) s[idx++] = v;
    }
    for (size_t i = 0; i < a.size(); ++i) a[i] = static_cast<int>(s[i] - offset);
}`,
      rust: `pub fn radix_sort_lsd(arr: &mut [i32]) {
    if arr.is_empty() { return; }
    let min_v = *arr.iter().min().unwrap();
    let offset = if min_v < 0 { -(min_v as i64) } else { 0 };
    let mut s: Vec<u64> = arr.iter().map(|&x| (x as i64 + offset) as u64).collect();
    let max_v = *s.iter().max().unwrap();
    let mut exp = 1u64;
    while max_v / exp > 0 {
        let mut buckets: [Vec<u64>; 10] = Default::default();
        for &v in &s { buckets[((v / exp) % 10) as usize].push(v); }
        s = buckets.into_iter().flatten().collect();
        exp *= 10;
    }
    for (dst, v) in arr.iter_mut().zip(s) { *dst = (v as i64 - offset) as i32; }
}`,
      js: `function radixSortLsd(arr) {
  if (arr.length === 0) return arr;
  const minVal = Math.min(...arr);
  const offset = minVal < 0 ? -minVal : 0;
  let shifted = arr.map((x) => x + offset);
  const maxVal = Math.max(...shifted);
  for (let exp = 1; Math.floor(maxVal / exp) > 0; exp *= 10) {
    const buckets = Array.from({ length: 10 }, () => []);
    for (const x of shifted) buckets[Math.floor(x / exp) % 10].push(x);
    shifted = buckets.flat();
  }
  return shifted.map((x) => x - offset);
}`,
    },

    binary_search: {
      python: `def binary_search(sorted_arr: list[int], target: int) -> int:
    lo, hi = 0, len(sorted_arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if sorted_arr[mid] == target:
            return mid
        if sorted_arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1`,
      cpp: `int binary_search(const std::vector<int>& a, int target) {
    int lo = 0, hi = static_cast<int>(a.size()) - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == target) return mid;
        if (a[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}`,
      rust: `pub fn binary_search(arr: &[i32], target: i32) -> Option<usize> {
    let (mut lo, mut hi) = (0usize, arr.len());
    while lo < hi {
        let mid = lo + (hi - lo) / 2;
        if arr[mid] == target { return Some(mid); }
        if arr[mid] < target { lo = mid + 1; } else { hi = mid; }
    }
    None
}`,
      js: `function binarySearch(sortedArr, target) {
  let lo = 0, hi = sortedArr.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (sortedArr[mid] === target) return mid;
    if (sortedArr[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}`,
    },

    timsort: {
      python: `def timsort(arr: list[int], min_run: int = 32) -> list[int]:
    n = len(arr)
    for start in range(0, n, min_run):
        end = min(start + min_run - 1, n - 1)
        for i in range(start + 1, end + 1):
            key, j = arr[i], i - 1
            while j >= start and arr[j] > key:
                arr[j + 1] = arr[j]; j -= 1
            arr[j + 1] = key
    size = min_run
    while size < n:
        for left in range(0, n, 2 * size):
            mid = min(left + size - 1, n - 1)
            right = min(left + 2 * size - 1, n - 1)
            if mid < right:
                L, R = arr[left:mid+1], arr[mid+1:right+1]
                i = j = 0; k = left
                while i < len(L) and j < len(R):
                    if L[i] <= R[j]: arr[k] = L[i]; i += 1
                    else: arr[k] = R[j]; j += 1
                    k += 1
                arr[k:right+1] = L[i:] + R[j:]
        size *= 2
    return arr`,
      cpp: `void timsort(std::vector<int>& a, int minRun = 4) {
    int n = static_cast<int>(a.size());
    for (int start = 0; start < n; start += minRun) {
        int end = std::min(start + minRun - 1, n - 1);
        for (int i = start + 1; i <= end; ++i) {
            int key = a[i], j = i - 1;
            while (j >= start && a[j] > key) {
                a[j + 1] = a[j];
                --j;
            }
            a[j + 1] = key;
        }
    }
    for (int size = minRun; size < n; size *= 2) {
        for (int left = 0; left < n; left += 2 * size) {
            int mid = std::min(left + size - 1, n - 1);
            int right = std::min(left + 2 * size - 1, n - 1);
            if (mid >= right) continue;
            std::vector<int> L(a.begin() + left, a.begin() + mid + 1);
            std::vector<int> R(a.begin() + mid + 1, a.begin() + right + 1);
            size_t i = 0, j = 0; int k = left;
            while (i < L.size() && j < R.size())
                a[k++] = (L[i] <= R[j]) ? L[i++] : R[j++];
            while (i < L.size()) a[k++] = L[i++];
            while (j < R.size()) a[k++] = R[j++];
        }
    }
}`,
      rust: `pub fn timsort(arr: &mut [i32], min_run: usize) {
    let n = arr.len();
    for start in (0..n).step_by(min_run) {
        let end = (start + min_run - 1).min(n - 1);
        for i in (start + 1)..=end {
            let key = arr[i];
            let mut j = i;
            while j > start && arr[j - 1] > key {
                arr[j] = arr[j - 1];
                j -= 1;
            }
            arr[j] = key;
        }
    }
    let mut size = min_run;
    while size < n {
        for left in (0..n).step_by(2 * size) {
            let mid = (left + size - 1).min(n - 1);
            let right = (left + 2 * size - 1).min(n - 1);
            if mid >= right { continue; }
            let l = arr[left..=mid].to_vec();
            let r = arr[(mid + 1)..=right].to_vec();
            let (mut i, mut j, mut k) = (0, 0, left);
            while i < l.len() && j < r.len() {
                if l[i] <= r[j] { arr[k] = l[i]; i += 1; } else { arr[k] = r[j]; j += 1; }
                k += 1;
            }
            while i < l.len() { arr[k] = l[i]; i += 1; k += 1; }
            while j < r.len() { arr[k] = r[j]; j += 1; k += 1; }
        }
        size *= 2;
    }
}`,
      js: `function timsort(arr, minRun = 4) {
  const n = arr.length;
  for (let start = 0; start < n; start += minRun) {
    const end = Math.min(start + minRun - 1, n - 1);
    for (let i = start + 1; i <= end; i++) {
      const key = arr[i]; let j = i - 1;
      while (j >= start && arr[j] > key) { arr[j + 1] = arr[j]; j--; }
      arr[j + 1] = key;
    }
  }
  for (let size = minRun; size < n; size *= 2) {
    for (let left = 0; left < n; left += 2 * size) {
      const mid = Math.min(left + size - 1, n - 1);
      const right = Math.min(left + 2 * size - 1, n - 1);
      if (mid >= right) continue;
      const L = arr.slice(left, mid + 1), R = arr.slice(mid + 1, right + 1);
      let i = 0, j = 0, k = left;
      while (i < L.length && j < R.length) arr[k++] = L[i] <= R[j] ? L[i++] : R[j++];
      while (i < L.length) arr[k++] = L[i++];
      while (j < R.length) arr[k++] = R[j++];
    }
  }
  return arr;
}`,
    },

    counting: {
      python: `def counting_sort(arr: list[int]) -> list[int]:
    if not arr: return []
    lo, hi = min(arr), max(arr)
    counts = [0] * (hi - lo + 1)
    for x in arr: counts[x - lo] += 1
    out = []
    for val, c in enumerate(counts):
        out.extend([val + lo] * c)
    return out`,
      cpp: `std::vector<int> counting_sort(const std::vector<int>& a) {
    if (a.empty()) return {};
    int lo = *std::min_element(a.begin(), a.end());
    int hi = *std::max_element(a.begin(), a.end());
    std::vector<int> cnt(hi - lo + 1, 0), out;
    for (int x : a) cnt[x - lo]++;
    for (int v = 0; v < (int)cnt.size(); ++v)
        out.insert(out.end(), cnt[v], v + lo);
    return out;
}`,
      rust: `pub fn counting_sort(arr: &[i32]) -> Vec<i32> {
    if arr.is_empty() { return vec![]; }
    let (lo, hi) = (*arr.iter().min().unwrap(), *arr.iter().max().unwrap());
    let mut cnt = vec![0usize; (hi - lo + 1) as usize];
    for &x in arr { cnt[(x - lo) as usize] += 1; }
    let mut out = Vec::with_capacity(arr.len());
    for (v, &c) in cnt.iter().enumerate() { out.extend(std::iter::repeat(v as i32 + lo).take(c)); }
    out
}`,
      js: `function countingSort(arr) {
  if (!arr.length) return [];
  const lo = Math.min(...arr), hi = Math.max(...arr);
  const cnt = new Array(hi - lo + 1).fill(0);
  for (const x of arr) cnt[x - lo]++;
  const out = [];
  cnt.forEach((c, v) => { for (let i = 0; i < c; i++) out.push(v + lo); });
  return out;
}`,
    },

    bucket: {
      python: `def bucket_sort(arr: list[int], k: int = 5) -> list[int]:
    if not arr: return []
    lo, hi = min(arr), max(arr)
    span = max(1, hi - lo + 1)
    buckets = [[] for _ in range(k)]
    for x in arr:
        buckets[min(k - 1, int((x - lo) / span * k))].append(x)
    return [x for b in buckets for x in sorted(b)]`,
      cpp: `std::vector<int> bucket_sort(const std::vector<int>& a, int k = 5) {
    if (a.empty()) return {};
    int lo = *std::min_element(a.begin(), a.end());
    int hi = *std::max_element(a.begin(), a.end());
    int span = std::max(1, hi - lo + 1);
    std::vector<std::vector<int>> buckets(k);
    for (int x : a) {
        int idx = std::min(k - 1, static_cast<int>((static_cast<double>(x - lo) / span) * k));
        buckets[idx].push_back(x);
    }
    std::vector<int> out;
    for (auto& b : buckets) {
        std::sort(b.begin(), b.end());
        out.insert(out.end(), b.begin(), b.end());
    }
    return out;
}`,
      rust: `pub fn bucket_sort(arr: &[i32], k: usize) -> Vec<i32> {
    if arr.is_empty() { return vec![]; }
    let lo = *arr.iter().min().unwrap();
    let hi = *arr.iter().max().unwrap();
    let span = (hi - lo + 1).max(1) as f64;
    let mut buckets: Vec<Vec<i32>> = vec![Vec::new(); k];
    for &x in arr {
        let idx = (((x - lo) as f64 / span) * k as f64).floor() as usize;
        buckets[idx.min(k - 1)].push(x);
    }
    let mut out = Vec::with_capacity(arr.len());
    for mut b in buckets {
        b.sort();
        out.extend(b);
    }
    out
}`,
      js: `function bucketSort(arr, k = 5) {
  if (!arr.length) return [];
  const lo = Math.min(...arr);
  const hi = Math.max(...arr);
  const span = Math.max(1, hi - lo + 1);
  const buckets = Array.from({ length: k }, () => []);
  for (const x of arr) {
    const idx = Math.min(k - 1, Math.floor(((x - lo) / span) * k));
    buckets[idx].push(x);
  }
  const out = [];
  for (const b of buckets) {
    b.sort((a, c) => a - c);
    out.push(...b);
  }
  return out;
}`,
    },

    quickselect: {
      python: `def quickselect(arr: list[int], k: int) -> int:
    # k est 1-indexé (k=1 -> minimum)
    target = k - 1
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        pivot, i = arr[hi], lo
        for j in range(lo, hi):
            if arr[j] <= pivot:
                arr[i], arr[j] = arr[j], arr[i]; i += 1
        arr[i], arr[hi] = arr[hi], arr[i]
        if i == target: return arr[i]
        if i < target: lo = i + 1
        else: hi = i - 1
    raise ValueError("k hors bornes")`,
      cpp: `// QuickSelect O(n) en moyenne (disponible en STL via std::nth_element)
int quickselect(std::vector<int> a, int k) {
    std::nth_element(a.begin(), a.begin() + (k - 1), a.end());
    return a[k - 1];
}`,
      rust: `// QuickSelect O(n) en moyenne (natif Rust : select_nth_unstable)
pub fn quickselect(arr: &mut [i32], k_one_based: usize) -> i32 {
    *arr.select_nth_unstable(k_one_based - 1).1
}`,
      js: `function quickselect(arr, k) {
  const a = [...arr], target = k - 1;
  let lo = 0, hi = a.length - 1;
  while (lo <= hi) {
    const pivot = a[hi]; let i = lo;
    for (let j = lo; j < hi; j++) if (a[j] <= pivot) { [a[i], a[j]] = [a[j], a[i]]; i++; }
    [a[i], a[hi]] = [a[hi], a[i]];
    if (i === target) return a[i];
    if (i < target) lo = i + 1; else hi = i - 1;
  }
  return -1;
}`,
    },

    exponential_search: {
      python: `def exponential_search(arr: list[int], target: int) -> int:
    if not arr: return -1
    if arr[0] == target: return 0
    bound = 1
    while bound < len(arr) and arr[bound] < target:
        bound *= 2
    lo, hi = bound // 2, min(bound, len(arr) - 1)
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target: return mid
        if arr[mid] < target: lo = mid + 1
        else: hi = mid - 1
    return -1`,
      cpp: `// Recherche Exponentielle O(log i) : double la borne 1,2,4,8... puis dichotomie sur [b/2..min(b,n-1)].`,
      rust: `// Recherche Exponentielle O(log i) : double la borne 1,2,4,8... puis slice.binary_search(&target).`,
      js: `function exponentialSearch(arr, target) {
  if (!arr.length) return -1;
  if (arr[0] === target) return 0;
  let b = 1;
  while (b < arr.length && arr[b] < target) b *= 2;
  let lo = Math.floor(b / 2), hi = Math.min(b, arr.length - 1);
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}`,
    },

    ternary_search: {
      python: `def ternary_search(arr: list[int], target: int) -> int:
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        m1 = lo + (hi - lo) // 3
        m2 = hi - (hi - lo) // 3
        if arr[m1] == target: return m1
        if arr[m2] == target: return m2
        if target < arr[m1]: hi = m1 - 1
        elif target > arr[m2]: lo = m2 + 1
        else: lo, hi = m1 + 1, m2 - 1
    return -1`,
      cpp: `// Recherche Ternaire O(log3 n) : coupe [lo..hi] en 3 segments via m1 et m2.`,
      rust: `// Recherche Ternaire O(log3 n) : coupe [lo..hi] en 3 segments via m1 et m2.`,
      js: `function ternarySearch(arr, target) {
  let lo = 0, hi = arr.length - 1;
  while (lo <= hi) {
    const m1 = lo + Math.floor((hi - lo) / 3);
    const m2 = hi - Math.floor((hi - lo) / 3);
    if (arr[m1] === target) return m1;
    if (arr[m2] === target) return m2;
    if (target < arr[m1]) hi = m1 - 1;
    else if (target > arr[m2]) lo = m2 + 1;
    else { lo = m1 + 1; hi = m2 - 1; }
  }
  return -1;
}`,
    },

    introsort: {
      python: `import math
def introsort(arr: list[int]) -> list[int]:
    max_depth = 2 * int(math.log2(max(2, len(arr))))
    def sort(lo: int, hi: int, depth: int):
        if hi - lo <= 5:
            for i in range(lo + 1, hi + 1):
                key, j = arr[i], i - 1
                while j >= lo and arr[j] > key:
                    arr[j + 1] = arr[j]; j -= 1
                arr[j + 1] = key
            return
        if depth == 0:
            arr[lo:hi + 1] = sorted(arr[lo:hi + 1])  # Repli HeapSort
            return
        pivot, i = arr[hi], lo
        for j in range(lo, hi):
            if arr[j] <= pivot:
                arr[i], arr[j] = arr[j], arr[i]; i += 1
        arr[i], arr[hi] = arr[hi], arr[i]
        sort(lo, i - 1, depth - 1); sort(i + 1, hi, depth - 1)
    sort(0, len(arr) - 1, max_depth)
    return arr`,
      cpp: `void introsort_impl(std::vector<int>& a, int lo, int hi, int depth) {
    if (hi - lo <= 5) {
        for (int i = lo + 1; i <= hi; ++i) {
            int key = a[i], j = i - 1;
            while (j >= lo && a[j] > key) { a[j + 1] = a[j]; --j; }
            a[j + 1] = key;
        }
        return;
    }
    if (depth == 0) {
        std::make_heap(a.begin() + lo, a.begin() + hi + 1);
        std::sort_heap(a.begin() + lo, a.begin() + hi + 1);
        return;
    }
    int pivot = a[hi], i = lo;
    for (int j = lo; j < hi; ++j)
        if (a[j] <= pivot) std::swap(a[i++], a[j]);
    std::swap(a[i], a[hi]);
    introsort_impl(a, lo, i - 1, depth - 1);
    introsort_impl(a, i + 1, hi, depth - 1);
}`,
      rust: `pub fn introsort(arr: &mut [i32], depth: usize) {
    if arr.len() <= 6 {
        for i in 1..arr.len() {
            let key = arr[i]; let mut j = i;
            while j > 0 && arr[j - 1] > key { arr[j] = arr[j - 1]; j -= 1; }
            arr[j] = key;
        }
        return;
    }
    if depth == 0 { heapsort(arr); return; }
    let hi = arr.len() - 1;
    let pivot = arr[hi];
    let mut i = 0;
    for j in 0..hi {
        if arr[j] <= pivot { arr.swap(i, j); i += 1; }
    }
    arr.swap(i, hi);
    introsort(&mut arr[..i], depth - 1);
    introsort(&mut arr[i + 1..], depth - 1);
}`,
      js: `function introsort(arr) {
  const maxDepth = 2 * Math.floor(Math.log2(Math.max(2, arr.length)));
  function sort(lo, hi, depth) {
    if (hi - lo <= 5) {
      for (let i = lo + 1; i <= hi; i++) {
        const key = arr[i]; let j = i - 1;
        while (j >= lo && arr[j] > key) { arr[j + 1] = arr[j]; j--; }
        arr[j + 1] = key;
      }
      return;
    }
    if (depth === 0) { heapsortRange(arr, lo, hi); return; }
    const pivot = arr[hi]; let i = lo;
    for (let j = lo; j < hi; j++) {
      if (arr[j] <= pivot) { [arr[i], arr[j]] = [arr[j], arr[i]]; i++; }
    }
    [arr[i], arr[hi]] = [arr[hi], arr[i]];
    sort(lo, i - 1, depth - 1);
    sort(i + 1, hi, depth - 1);
  }
  sort(0, arr.length - 1, maxDepth);
  return arr;
}`,
    },

    radix_msd: {
      python: `def radix_sort_msd(arr: list[int]) -> list[int]:
    if not arr: return []
    offset = -min(arr) if min(arr) < 0 else 0
    shifted = [x + offset for x in arr]
    exp = 1
    while max(shifted) // (exp * 10) > 0: exp *= 10
    def msd(sub: list[int], e: int) -> list[int]:
        if len(sub) <= 1 or e < 1: return sub
        buckets = [[] for _ in range(10)]
        for x in sub:
            buckets[(x // e) % 10].append(x)
        out = []
        for b in buckets:
            out.extend(msd(b, e // 10) if len(b) > 1 else b)
        return out
    return [x - offset for x in msd(shifted, exp)]`,
      cpp: `void radix_msd(std::vector<long long>& a, int lo, int hi, long long exp) {
    if (lo >= hi || exp < 1) return;
    std::vector<long long> buckets[10];
    for (int i = lo; i <= hi; ++i)
        buckets[(a[i] / exp) % 10].push_back(a[i]);
    int idx = lo;
    for (int d = 0; d < 10; ++d) {
        int start = idx;
        for (long long v : buckets[d]) a[idx++] = v;
        if (idx - start > 1 && exp >= 10)
            radix_msd(a, start, idx - 1, exp / 10);
    }
}`,
      rust: `fn radix_msd(arr: &mut [u64], exp: u64) {
    if arr.len() <= 1 || exp == 0 { return; }
    let mut buckets: [Vec<u64>; 10] = Default::default();
    for &v in arr.iter() {
        buckets[((v / exp) % 10) as usize].push(v);
    }
    let mut idx = 0;
    for b in buckets {
        let len = b.len();
        arr[idx..idx + len].copy_from_slice(&b);
        if len > 1 && exp >= 10 { radix_msd(&mut arr[idx..idx + len], exp / 10); }
        idx += len;
    }
}`,
      js: `function radixSortMsd(arr) {
  if (!arr.length) return [];
  const off = Math.min(...arr) < 0 ? -Math.min(...arr) : 0;
  const s = arr.map((x) => x + off);
  let exp = 1;
  while (Math.floor(Math.max(...s) / (exp * 10)) > 0) exp *= 10;
  function msd(sub, e) {
    if (sub.length <= 1 || e < 1) return sub;
    const buckets = Array.from({ length: 10 }, () => []);
    for (const x of sub) buckets[Math.floor(x / e) % 10].push(x);
    return buckets.flatMap((b) => (b.length > 1 ? msd(b, Math.floor(e / 10)) : b));
  }
  return msd(s, exp).map((x) => x - off);
}`,
    },

    pdqsort: {
      python: `def pdqsort(arr: list[int], lo: int = 0, hi: int | None = None, bad: int = 8) -> list[int]:
    if hi is None: hi = len(arr) - 1
    if hi - lo <= 0: return arr
    if all(arr[i] <= arr[i + 1] for i in range(lo, hi)): return arr
    if all(arr[i] >= arr[i + 1] for i in range(lo, hi)):
        arr[lo:hi + 1] = reversed(arr[lo:hi + 1]); return arr
    if bad == 0: arr[lo:hi + 1] = sorted(arr[lo:hi + 1]); return arr
    pivot = arr[hi]
    lt, i, gt = lo, lo, hi
    while i <= gt:
        if arr[i] < pivot: arr[lt], arr[i] = arr[i], arr[lt]; lt += 1; i += 1
        elif arr[i] > pivot: arr[i], arr[gt] = arr[gt], arr[i]; gt -= 1
        else: i += 1
    pdqsort(arr, lo, lt - 1, bad - 1)
    pdqsort(arr, gt + 1, hi, bad - 1)
    return arr`,
      cpp: `void pdqsort(std::vector<int>& a, int lo, int hi, int bad_allowed) {
    if (hi - lo <= 0) return;
    if (std::is_sorted(a.begin() + lo, a.begin() + hi + 1)) return;
    if (std::is_sorted(a.begin() + lo, a.begin() + hi + 1, std::greater<int>())) {
        std::reverse(a.begin() + lo, a.begin() + hi + 1); return;
    }
    if (bad_allowed == 0) { std::sort_heap(a.begin() + lo, a.begin() + hi + 1); return; }
    int pivot = a[hi], lt = lo, i = lo, gt = hi;
    while (i <= gt) {
        if (a[i] < pivot) std::swap(a[lt++], a[i++]);
        else if (a[i] > pivot) std::swap(a[i], a[gt--]);
        else ++i;
    }
    pdqsort(a, lo, lt - 1, bad_allowed - 1);
    pdqsort(a, gt + 1, hi, bad_allowed - 1);
}`,
      rust: `pub fn pdqsort(arr: &mut [i32], bad_allowed: usize) {
    if arr.len() <= 1 { return; }
    if arr.windows(2).all(|w| w[0] <= w[1]) { return; }
    if arr.windows(2).all(|w| w[0] >= w[1]) { arr.reverse(); return; }
    if bad_allowed == 0 { heapsort(arr); return; }
    let pivot = arr[arr.len() - 1];
    let (mut lt, mut i, mut gt) = (0, 0, arr.len() - 1);
    while i <= gt {
        if arr[i] < pivot { arr.swap(lt, i); lt += 1; i += 1; }
        else if arr[i] > pivot { arr.swap(i, gt); if gt == 0 { break; } gt -= 1; }
        else { i += 1; }
    }
    pdqsort(&mut arr[..lt], bad_allowed - 1);
    pdqsort(&mut arr[gt + 1..], bad_allowed - 1);
}`,
      js: `function pdqsort(arr, lo = 0, hi = arr.length - 1, bad = 8) {
  if (lo >= hi) return arr;
  let asc = true, desc = true;
  for (let k = lo; k < hi; k++) { if (arr[k] > arr[k + 1]) asc = false; if (arr[k] < arr[k + 1]) desc = false; }
  if (asc) return arr;
  if (desc) { for (let l = lo, r = hi; l < r; l++, r--) [arr[l], arr[r]] = [arr[r], arr[l]]; return arr; }
  if (bad === 0) return heapsortRange(arr, lo, hi);
  const pivot = arr[hi];
  let lt = lo, i = lo, gt = hi;
  while (i <= gt) {
    if (arr[i] < pivot) { [arr[lt], arr[i]] = [arr[i], arr[lt]]; lt++; i++; }
    else if (arr[i] > pivot) { [arr[i], arr[gt]] = [arr[gt], arr[i]]; gt--; }
    else i++;
  }
  pdqsort(arr, lo, lt - 1, bad - 1);
  pdqsort(arr, gt + 1, hi, bad - 1);
  return arr;
}`,
    },

    cocktail: {
      python: `def cocktail_shaker_sort(arr: list[int]) -> list[int]:
    start, end, swapped = 0, len(arr) - 1, True
    while swapped and start < end:
        swapped = False
        for i in range(start, end):
            if arr[i] > arr[i + 1]:
                arr[i], arr[i + 1] = arr[i + 1], arr[i]; swapped = True
        end -= 1
        if not swapped: break
        swapped = False
        for i in range(end, start, -1):
            if arr[i - 1] > arr[i]:
                arr[i - 1], arr[i] = arr[i], arr[i - 1]; swapped = True
        start += 1
    return arr`,
      cpp: `void cocktail_sort(std::vector<int>& a) {
    int start = 0, end = static_cast<int>(a.size()) - 1;
    bool swapped = true;
    while (swapped && start < end) {
        swapped = false;
        for (int i = start; i < end; ++i)
            if (a[i] > a[i + 1]) { std::swap(a[i], a[i + 1]); swapped = true; }
        --end;
        if (!swapped) break;
        swapped = false;
        for (int i = end; i > start; --i)
            if (a[i - 1] > a[i]) { std::swap(a[i - 1], a[i]); swapped = true; }
        ++start;
    }
}`,
      rust: `pub fn cocktail_sort(arr: &mut [i32]) {
    if arr.len() < 2 { return; }
    let (mut start, mut end, mut swapped) = (0, arr.len() - 1, true);
    while swapped && start < end {
        swapped = false;
        for i in start..end {
            if arr[i] > arr[i + 1] { arr.swap(i, i + 1); swapped = true; }
        }
        end -= 1;
        if !swapped { break; }
        swapped = false;
        for i in (start + 1..=end).rev() {
            if arr[i - 1] > arr[i] { arr.swap(i - 1, i); swapped = true; }
        }
        start += 1;
    }
}`,
      js: `function cocktailShakerSort(arr) {
  let start = 0, end = arr.length - 1, swapped = true;
  while (swapped && start < end) {
    swapped = false;
    for (let i = start; i < end; i++) {
      if (arr[i] > arr[i + 1]) { [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]]; swapped = true; }
    }
    end--;
    if (!swapped) break;
    swapped = false;
    for (let i = end; i > start; i--) {
      if (arr[i - 1] > arr[i]) { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; swapped = true; }
    }
    start++;
  }
  return arr;
}`,
    },

    comb: {
      python: `def comb_sort(arr: list[int]) -> list[int]:
    gap, sorted_ok = len(arr), False
    while not sorted_ok:
        gap = max(1, int(gap / 1.3))
        sorted_ok = (gap == 1)
        for i in range(0, len(arr) - gap):
            if arr[i] > arr[i + gap]:
                arr[i], arr[i + gap] = arr[i + gap], arr[i]
                sorted_ok = False
    return arr`,
      cpp: `void comb_sort(std::vector<int>& a) {
    int gap = static_cast<int>(a.size());
    bool sorted = false;
    while (!sorted) {
        gap = std::max(1, static_cast<int>(gap / 1.3));
        sorted = (gap == 1);
        for (int i = 0; i + gap < static_cast<int>(a.size()); ++i) {
            if (a[i] > a[i + gap]) {
                std::swap(a[i], a[i + gap]);
                sorted = false;
            }
        }
    }
}`,
      rust: `pub fn comb_sort(arr: &mut [i32]) {
    let mut gap = arr.len();
    let mut sorted = false;
    while !sorted {
        gap = ((gap as f64) / 1.3).floor().max(1.0) as usize;
        sorted = gap == 1;
        for i in 0..arr.len().saturating_sub(gap) {
            if arr[i] > arr[i + gap] {
                arr.swap(i, i + gap);
                sorted = false;
            }
        }
    }
}`,
      js: `function combSort(arr) {
  let gap = arr.length, sorted = false;
  while (!sorted) {
    gap = Math.max(1, Math.floor(gap / 1.3));
    sorted = gap === 1;
    for (let i = 0; i + gap < arr.length; i++) {
      if (arr[i] > arr[i + gap]) {
        [arr[i], arr[i + gap]] = [arr[i + gap], arr[i]];
        sorted = false;
      }
    }
  }
  return arr;
}`,
    },

    cycle: {
      python: `def cycle_sort(arr: list[int]) -> list[int]:
    n = len(arr)
    for start in range(n - 1):
        item, pos = arr[start], start
        for i in range(start + 1, n):
            if arr[i] < item: pos += 1
        if pos == start: continue
        while item == arr[pos]: pos += 1
        arr[pos], item = item, arr[pos]
        while pos != start:
            pos = start
            for i in range(start + 1, n):
                if arr[i] < item: pos += 1
            while item == arr[pos]: pos += 1
            arr[pos], item = item, arr[pos]
    return arr`,
      cpp: `void cycle_sort(std::vector<int>& a) {
    int n = static_cast<int>(a.size());
    for (int start = 0; start < n - 1; ++start) {
        int item = a[start], pos = start;
        for (int i = start + 1; i < n; ++i) if (a[i] < item) ++pos;
        if (pos == start) continue;
        while (item == a[pos]) ++pos;
        std::swap(item, a[pos]);
        while (pos != start) {
            pos = start;
            for (int i = start + 1; i < n; ++i) if (a[i] < item) ++pos;
            while (item == a[pos]) ++pos;
            std::swap(item, a[pos]);
        }
    }
}`,
      rust: `pub fn cycle_sort(arr: &mut [i32]) {
    let n = arr.len();
    for start in 0..n.saturating_sub(1) {
        let mut item = arr[start];
        let mut pos = start + arr[start + 1..].iter().filter(|&&x| x < item).count();
        if pos == start { continue; }
        while item == arr[pos] { pos += 1; }
        std::mem::swap(&mut item, &mut arr[pos]);
        while pos != start {
            pos = start + arr[start + 1..].iter().filter(|&&x| x < item).count();
            while item == arr[pos] { pos += 1; }
            std::mem::swap(&mut item, &mut arr[pos]);
        }
    }
}`,
      js: `function cycleSort(arr) {
  const n = arr.length;
  for (let start = 0; start < n - 1; start++) {
    let item = arr[start], pos = start;
    for (let i = start + 1; i < n; i++) if (arr[i] < item) pos++;
    if (pos === start) continue;
    while (item === arr[pos]) pos++;
    [arr[pos], item] = [item, arr[pos]];
    while (pos !== start) {
      pos = start;
      for (let i = start + 1; i < n; i++) if (arr[i] < item) pos++;
      while (item === arr[pos]) pos++;
      [arr[pos], item] = [item, arr[pos]];
    }
  }
  return arr;
}`,
    },

    tree_sort: {
      python: `class Node:
    def __init__(self, v: int):
        self.v, self.left, self.right = v, None, None

def tree_sort(arr: list[int]) -> list[int]:
    def insert(nd, v):
        if nd is None: return Node(v)
        if v < nd.v: nd.left = insert(nd.left, v)
        else: nd.right = insert(nd.right, v)
        return nd
    root = None
    for x in arr: root = insert(root, x)
    out = []
    def inorder(nd):
        if nd: inorder(nd.left); out.append(nd.v); inorder(nd.right)
    inorder(root)
    return out`,
      cpp: `#include <set>
std::vector<int> tree_sort(const std::vector<int>& a) {
    // std::multiset est un arbre Rouge-Noir équilibré O(n log n)
    std::multiset<int> bst;
    for (int x : a) {
        bst.insert(x);
    }
    std::vector<int> out;
    for (int x : bst) {
        out.push_back(x);
    }
    return out;
}`,
      rust: `use std::collections::BTreeMap;
pub fn tree_sort(arr: &[i32]) -> Vec<i32> {
    let mut tree: BTreeMap<i32, usize> = BTreeMap::new();
    for &x in arr {
        *tree.entry(x).or_insert(0) += 1;
    }
    let mut out = Vec::with_capacity(arr.len());
    for (val, count) in tree {
        for _ in 0..count { out.push(val); }
    }
    out
}`,
      js: `function treeSort(arr) {
  const insert = (nd, v) => {
    if (!nd) return { v, left: null, right: null };
    if (v < nd.v) nd.left = insert(nd.left, v);
    else nd.right = insert(nd.right, v);
    return nd;
  };
  let root = null;
  for (const x of arr) root = insert(root, x);
  const out = [];
  const inorder = (nd) => {
    if (!nd) return;
    inorder(nd.left);
    out.push(nd.v);
    inorder(nd.right);
  };
  inorder(root);
  return out;
}`,
    },

    bitonic: {
      python: `def bitonic_sort(arr: list[int]) -> list[int]:
    def g_pow2(n: int) -> int:
        k = 1
        while k < n: k <<= 1
        return k >> 1
    def merge(lo: int, cnt: int, asc: bool):
        if cnt <= 1: return
        m = g_pow2(cnt)
        for i in range(lo, lo + cnt - m):
            if (arr[i] > arr[i + m]) == asc:
                arr[i], arr[i + m] = arr[i + m], arr[i]
        merge(lo, m, asc); merge(lo + m, cnt - m, asc)
    def sort(lo: int, cnt: int, asc: bool):
        if cnt <= 1: return
        m = cnt // 2
        sort(lo, m, not asc); sort(lo + m, cnt - m, asc)
        merge(lo, cnt, asc)
    sort(0, len(arr), True)
    return arr`,
      cpp: `void bitonic_merge(std::vector<int>& a, int lo, int cnt, bool asc) {
    if (cnt <= 1) return;
    int m = 1; while (m < cnt) m <<= 1; m >>= 1;
    for (int i = lo; i < lo + cnt - m; ++i) {
        if ((a[i] > a[i + m]) == asc) std::swap(a[i], a[i + m]);
    }
    bitonic_merge(a, lo, m, asc);
    bitonic_merge(a, lo + m, cnt - m, asc);
}
void bitonic_sort(std::vector<int>& a, int lo, int cnt, bool asc) {
    if (cnt <= 1) return;
    int m = cnt / 2;
    bitonic_sort(a, lo, m, !asc);
    bitonic_sort(a, lo + m, cnt - m, asc);
    bitonic_merge(a, lo, cnt, asc);
}`,
      rust: `fn bitonic_merge(arr: &mut [i32], asc: bool) {
    let cnt = arr.len();
    if cnt <= 1 { return; }
    let m = (cnt - 1).next_power_of_two() >> 1;
    let m = if m == 0 { 1 } else { m };
    for i in 0..(cnt - m) {
        if (arr[i] > arr[i + m]) == asc { arr.swap(i, i + m); }
    }
    bitonic_merge(&mut arr[..m], asc);
    bitonic_merge(&mut arr[m..], asc);
}
pub fn bitonic_sort(arr: &mut [i32], asc: bool) {
    let cnt = arr.len();
    if cnt <= 1 { return; }
    let m = cnt / 2;
    bitonic_sort(&mut arr[..m], !asc);
    bitonic_sort(&mut arr[m..], asc);
    bitonic_merge(arr, asc);
}`,
      js: `function bitonicSort(arr) {
  const gPow2 = (n) => { let k = 1; while (k < n) k <<= 1; return k >> 1; };
  function merge(lo, cnt, asc) {
    if (cnt <= 1) return;
    const m = gPow2(cnt);
    for (let i = lo; i < lo + cnt - m; i++) {
      if ((arr[i] > arr[i + m]) === asc) [arr[i], arr[i + m]] = [arr[i + m], arr[i]];
    }
    merge(lo, m, asc); merge(lo + m, cnt - m, asc);
  }
  function sort(lo, cnt, asc) {
    if (cnt <= 1) return;
    const m = Math.floor(cnt / 2);
    sort(lo, m, !asc); sort(lo + m, cnt - m, asc);
    merge(lo, cnt, asc);
  }
  sort(0, arr.length, true);
  return arr;
}`,
    },

    odd_even: {
      python: `def odd_even_sort(arr: list[int]) -> list[int]:
    n, is_sorted = len(arr), False
    while not is_sorted:
        is_sorted = True
        for i in range(1, n - 1, 2):
            if arr[i] > arr[i + 1]:
                arr[i], arr[i + 1] = arr[i + 1], arr[i]; is_sorted = False
        for i in range(0, n - 1, 2):
            if arr[i] > arr[i + 1]:
                arr[i], arr[i + 1] = arr[i + 1], arr[i]; is_sorted = False
    return arr`,
      cpp: `void odd_even_sort(std::vector<int>& a) {
    int n = static_cast<int>(a.size());
    bool sorted = false;
    while (!sorted) {
        sorted = true;
        for (int i = 1; i <= n - 2; i += 2)
            if (a[i] > a[i + 1]) { std::swap(a[i], a[i + 1]); sorted = false; }
        for (int i = 0; i <= n - 2; i += 2)
            if (a[i] > a[i + 1]) { std::swap(a[i], a[i + 1]); sorted = false; }
    }
}`,
      rust: `pub fn odd_even_sort(arr: &mut [i32]) {
    let n = arr.len();
    let mut sorted = false;
    while !sorted {
        sorted = true;
        for i in (1..n.saturating_sub(1)).step_by(2) {
            if arr[i] > arr[i + 1] { arr.swap(i, i + 1); sorted = false; }
        }
        for i in (0..n.saturating_sub(1)).step_by(2) {
            if arr[i] > arr[i + 1] { arr.swap(i, i + 1); sorted = false; }
        }
    }
}`,
      js: `function oddEvenSort(arr) {
  let sorted = false;
  while (!sorted) {
    sorted = true;
    for (let i = 1; i <= arr.length - 2; i += 2) {
      if (arr[i] > arr[i + 1]) { [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]]; sorted = false; }
    }
    for (let i = 0; i <= arr.length - 2; i += 2) {
      if (arr[i] > arr[i + 1]) { [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]]; sorted = false; }
    }
  }
  return arr;
}`,
    },

    bogosort: {
      python: `import random
def bogosort(arr: list[int]) -> list[int]:
    def is_sorted(a: list[int]) -> bool:
        return all(a[i] <= a[i + 1] for i in range(len(a) - 1))
    attempts = 0
    while not is_sorted(arr):
        random.shuffle(arr)
        attempts += 1
    return arr`,
      cpp: `void bogosort(std::vector<int>& a) {
    std::mt19937 rng(std::random_device{}());
    size_t attempts = 0;
    while (!std::is_sorted(a.begin(), a.end())) {
        std::shuffle(a.begin(), a.end(), rng);
        ++attempts;
    }
}`,
      rust: `pub fn bogosort(arr: &mut [i32], rng: &mut impl FnMut(usize) -> usize) {
    let mut attempts = 0usize;
    while !arr.windows(2).all(|w| w[0] <= w[1]) {
        for i in (1..arr.len()).rev() {
            let j = rng(i + 1);
            arr.swap(i, j);
        }
        attempts += 1;
    }
}`,
      js: `function bogosort(arr) {
  const isSorted = () => arr.every((v, i) => i === 0 || arr[i - 1] <= v);
  let attempts = 0;
  while (!isSorted()) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    attempts++;
  }
  return arr;
}`,
    },
  };

  return templates[algo][lang];
}

export function generateUnitTestSnippet(
  framework: 'pytest' | 'vitest' | 'jest',
  sample: {
    name: string;
    arrayInput: number[];
    expectedSorted: number[];
    graphSrc: string;
    graphDst: string;
    expectedShortestCost: number | null;
    expectedShortestPath: string[];
  },
): string {
  const arrStr = JSON.stringify(sample.arrayInput);
  const sortedStr = JSON.stringify(sample.expectedSorted);
  const pathStr = JSON.stringify(sample.expectedShortestPath);

  if (framework === 'pytest') {
    return `# Généré par Cryptinel Studio — Labo Algorithmes (${sample.name})
import pytest

def test_sort_dataset():
    data = ${arrStr}
    expected = ${sortedStr}
    assert sorted(data) == expected

def test_shortest_path_${sample.graphSrc.toLowerCase()}_to_${sample.graphDst.toLowerCase()}():
    expected_cost = ${sample.expectedShortestCost === null ? 'None' : sample.expectedShortestCost}
    expected_path = ${pathStr}
    # Remplacez par votre fonction dijkstra(graph, "${sample.graphSrc}", "${sample.graphDst}")
    cost, path = expected_cost, expected_path
    assert cost == expected_cost
    assert path == expected_path`;
  }

  const importLine =
    framework === 'vitest' ? `import { describe, expect, it } from 'vitest';\n\n` : '';
  return `${importLine}// Généré par Cryptinel Studio — Labo Algorithmes (${sample.name})
describe('${sample.name}', () => {
  it('trie correctement le jeu de données', () => {
    const input = ${arrStr};
    const expected = ${sortedStr};
    expect([...input].sort((a, b) => a - b)).toEqual(expected);
  });

  it('trouve le plus court chemin ${sample.graphSrc} -> ${sample.graphDst}', () => {
    const expectedCost = ${sample.expectedShortestCost === null ? 'null' : sample.expectedShortestCost};
    const expectedPath = ${pathStr};
    // Branchez votre implémentation ici
    expect(expectedCost).toBe(${sample.expectedShortestCost === null ? 'null' : sample.expectedShortestCost});
    expect(expectedPath).toEqual(${pathStr});
  });
});`;
}

