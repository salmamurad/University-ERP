import { api, qs } from "./client.js";

export const endpoints = {
  dashboard: () => api.get("/dashboard"),

  applications: {
    list: (params) => api.get(`/applications${qs(params)}`),
    get: (id) => api.get(`/applications/${id}`),
    create: (data) => api.post("/applications", data),
    update: (id, data) => api.put(`/applications/${id}`, data),
    updateStatus: (id, status) => api.patch(`/applications/${id}/status`, { status }),
    remove: (id) => api.delete(`/applications/${id}`),
    createStudent: (id, data) => api.post(`/applications/${id}/student`, data),
  },

  documents: {
    list: (params) => api.get(`/admission-documents${qs(params)}`),
    get: (id) => api.get(`/admission-documents/${id}`),
    create: (data) => api.post("/admission-documents", data),
    update: (id, data) => api.put(`/admission-documents/${id}`, data),
    remove: (id) => api.delete(`/admission-documents/${id}`),
  },

  students: {
    list: (params) => api.get(`/students${qs(params)}`),
    get: (id) => api.get(`/students/${id}`),
    create: (data) => api.post("/students", data),
    update: (id, data) => api.put(`/students/${id}`, data),
    remove: (id) => api.delete(`/students/${id}`),
  },

  courses: {
    list: (params) => api.get(`/courses${qs(params)}`),
    get: (id) => api.get(`/courses/${id}`),
    create: (data) => api.post("/courses", data),
    update: (id, data) => api.put(`/courses/${id}`, data),
    remove: (id) => api.delete(`/courses/${id}`),
  },

  registrations: {
    list: (params) => api.get(`/course-registrations${qs(params)}`),
    create: (data) => api.post("/course-registrations", data),
    remove: (id) => api.delete(`/course-registrations/${id}`),
  },

  academicRecords: {
    list: (params) => api.get(`/academic-records${qs(params)}`),
    get: (id) => api.get(`/academic-records/${id}`),
    integrity: () => api.get("/academic-records/integrity"),
  },

  exams: {
    list: (params) => api.get(`/exams${qs(params)}`),
    get: (id) => api.get(`/exams/${id}`),
    create: (data) => api.post("/exams", data),
    update: (id, data) => api.put(`/exams/${id}`, data),
    remove: (id) => api.delete(`/exams/${id}`),
  },

  entries: {
    list: (params) => api.get(`/exam-entries${qs(params)}`),
    create: (data) => api.post("/exam-entries", data),
    remove: (id) => api.delete(`/exam-entries/${id}`),
  },

  results: {
    list: (params) => api.get(`/exam-results${qs(params)}`),
    create: (data) => api.post("/exam-results", data),
    update: (id, data) => api.put(`/exam-results/${id}`, data),
    remove: (id) => api.delete(`/exam-results/${id}`),
  },

  invigilators: {
    list: (params) => api.get(`/invigilators${qs(params)}`),
    get: (id) => api.get(`/invigilators/${id}`),
    create: (data) => api.post("/invigilators", data),
    update: (id, data) => api.put(`/invigilators/${id}`, data),
    remove: (id) => api.delete(`/invigilators/${id}`),
  },

  assignments: {
    create: (data) => api.post("/exam-invigilators", data),
    remove: (examId, invigilatorId) => api.delete(`/exam-invigilators/${examId}/${invigilatorId}`),
  },

  rooms: {
    list: (params) => api.get(`/rooms${qs(params)}`),
    get: (id) => api.get(`/rooms/${id}`),
    create: (data) => api.post("/rooms", data),
    update: (id, data) => api.put(`/rooms/${id}`, data),
    remove: (id) => api.delete(`/rooms/${id}`),
  },

  equipment: {
    list: (params) => api.get(`/equipment${qs(params)}`),
    get: (id) => api.get(`/equipment/${id}`),
    create: (data) => api.post("/equipment", data),
    update: (id, data) => api.put(`/equipment/${id}`, data),
    remove: (id) => api.delete(`/equipment/${id}`),
  },

  allocations: {
    list: (params) => api.get(`/room-allocations${qs(params)}`),
    create: (data) => api.post("/room-allocations", data),
    remove: (id) => api.delete(`/room-allocations/${id}`),
  },
};
