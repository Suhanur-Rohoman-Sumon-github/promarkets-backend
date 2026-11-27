const notFoundRoute = (req, res) => {
  return res.status(404).json({
    success: false,
    message: "API Not Found !!",
    error: {
      path: req.originalUrl,
    },
  });
};

export default notFoundRoute;
