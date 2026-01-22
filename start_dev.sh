#!/bin/bash
echo "Starting Backend and Frontend..."

# Start Backend
cd Backend
npm run dev &
BACKEND_PID=$!

# Start Frontend
cd ../Frontend
npm run dev &
FRONTEND_PID=$!

# Trap cleanup
trap "kill $BACKEND_PID $FRONTEND_PID; exit" SIGINT SIGTERM

wait
